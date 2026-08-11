import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { ProjectMemberStatus, Role } from '../../common/enums';
import { CustomersService } from '../../customers/services/customers.service';
import { CreateProjectDto, UpdateProjectDto } from '../dto/project.dto';
import { QueryProjectActivitiesDto } from '../dto/query-project-activities.dto';
import { QueryProjectsDto } from '../dto/query-projects.dto';
import { ProjectMembersRepository } from '../repositories/project-members.repository';
import { ProjectTicketsRepository } from '../repositories/project-tickets.repository';
import { ProjectsRepository } from '../repositories/projects.repository';
import { SequencesRepository } from '../../sequences/sequences.repository';
import { hasChanges, pickChanges } from '../utils/activity-diff.util';
import { serializeProject } from '../utils/project.serializer';
import { ProjectActivitiesService } from './project-activities.service';
import { ProjectAccessService } from './project-access.service';
import { ProjectOverviewService } from './project-overview.service';
import { ProjectProgressService } from './project-progress.service';

const TRACKED_FIELDS = [
  'name',
  'customerId',
  'description',
  'startDate',
  'endDate',
  'maxHours',
  'label',
  'status',
];

@Injectable()
export class ProjectsService {
  constructor(
    private readonly projectsRepository: ProjectsRepository,
    private readonly projectTicketsRepository: ProjectTicketsRepository,
    private readonly sequencesRepository: SequencesRepository,
    private readonly membersRepository: ProjectMembersRepository,
    private readonly customersService: CustomersService,
    private readonly activitiesService: ProjectActivitiesService,
    private readonly progressService: ProjectProgressService,
    private readonly overviewService: ProjectOverviewService,
    private readonly accessService: ProjectAccessService,
  ) {}

  async create(dto: CreateProjectDto, user: AuthUser) {
    this.accessService.assertCanCreate(user);
    await this.validateProjectPayload(dto);

    const projectId = await this.sequencesRepository.getNextProjectId();
    const project = await this.projectsRepository.create({
      projectId,
      name: dto.name.trim(),
      customerId: dto.customerId,
      description: dto.description?.trim() ?? '',
      startDate: new Date(dto.startDate),
      endDate: dto.endDate ? new Date(dto.endDate) : null,
      maxHours: dto.maxHours,
      label: dto.label?.trim() ?? '',
      status: dto.status,
      progressPercentage: 0,
      createdBy: user.id,
      updatedBy: user.id,
    });

    if (user.role === Role.STAFF) {
      await this.membersRepository.create({
        projectId: project._id.toString(),
        employeeId: user.id,
        internalHours: dto.maxHours,
        externalHours: 0,
        assignedBy: user.id,
        status: ProjectMemberStatus.ACTIVE,
      });
    }

    await this.activitiesService.logProjectCreated(
      project._id.toString(),
      user.id,
      serializeProject(project),
    );

    return this.findById(project._id.toString(), user);
  }

  async findAll(query: QueryProjectsDto, user: AuthUser) {
    const scopedQuery = await this.accessService.applyAccessScope(query, user);
    return this.projectsRepository.findPaginated(scopedQuery);
  }

  async findById(id: string, user: AuthUser) {
    const project = await this.projectsRepository.findByIdWithCustomer(id);
    if (!project) {
      throw new NotFoundException('Project not found');
    }

    await this.accessService.assertCanView(id, user, project.customerId?.toString());

    const memberCount = await this.membersRepository.countActiveByProject(id);
    const overview = await this.overviewService.getOverviewStats(
      id,
      project.maxHours as number,
      memberCount,
    );

    return { ...project, overview };
  }

  async getActivities(
    projectId: string,
    query: QueryProjectActivitiesDto,
    user: AuthUser,
  ) {
    const project = await this.projectsRepository.findById(projectId);
    if (!project) {
      throw new NotFoundException('Project not found');
    }

    await this.accessService.assertCanView(
      projectId,
      user,
      project.customerId?.toString(),
    );

    return this.activitiesService.findByProject(projectId, query.page, query.limit);
  }

  async update(id: string, dto: UpdateProjectDto, user: AuthUser) {
    await this.accessService.assertCanManage(id, user);

    const existing = await this.projectsRepository.findById(id);
    if (!existing) {
      throw new NotFoundException('Project not found');
    }

    const before = serializeProject(existing);

    if (dto.customerId) {
      await this.customersService.ensureActive(dto.customerId);
    }

    const nextName = dto.name?.trim() ?? existing.name;
    const nextCustomerId = dto.customerId ?? existing.customerId.toString();

    if (dto.name || dto.customerId) {
      const duplicate = await this.projectsRepository.existsByNameAndCustomer(
        nextName,
        nextCustomerId,
        id,
      );
      if (duplicate) {
        throw new BadRequestException('Project name must be unique for this customer');
      }
    }

    const startDate = dto.startDate ? new Date(dto.startDate) : existing.startDate;
    const endDate =
      dto.endDate === null ? null : dto.endDate ? new Date(dto.endDate) : existing.endDate;

    this.validateDates(startDate, endDate);
    if (dto.maxHours !== undefined && dto.maxHours <= 0) {
      throw new BadRequestException('Maximum project hours must be greater than zero');
    }

    const updated = await this.projectsRepository.updateById(id, {
      ...(dto.name !== undefined && { name: dto.name.trim() }),
      ...(dto.customerId !== undefined && { customerId: dto.customerId }),
      ...(dto.description !== undefined && { description: dto.description.trim() }),
      ...(dto.startDate !== undefined && { startDate }),
      ...(dto.endDate !== undefined && { endDate }),
      ...(dto.maxHours !== undefined && { maxHours: dto.maxHours }),
      ...(dto.label !== undefined && { label: dto.label.trim() }),
      ...(dto.status !== undefined && { status: dto.status }),
      updatedBy: user.id,
    });

    if (!updated) {
      throw new NotFoundException('Project not found');
    }

    const after = serializeProject(updated);
    const { oldValue, newValue } = pickChanges(before, after, TRACKED_FIELDS);

    if (hasChanges(oldValue, newValue)) {
      await this.activitiesService.logProjectUpdated(id, user.id, oldValue, newValue);
    }

    if (dto.status !== undefined && dto.status !== before.status) {
      await this.activitiesService.logStatusChanged(
        id,
        user.id,
        String(before.status),
        dto.status,
      );
    }

    const progressPercentage = await this.progressService.calculate(id, updated.maxHours);
    if (progressPercentage !== updated.progressPercentage) {
      await this.projectsRepository.updateById(id, { progressPercentage });
    }

    return this.findById(id, user);
  }

  async remove(id: string, user: AuthUser) {
    this.accessService.assertAdmin(user);

    const ticketCount = await this.projectTicketsRepository.countByProject(id);
    if (ticketCount > 0) {
      throw new BadRequestException('Cannot delete a project that has tickets');
    }

    const project = await this.projectsRepository.softDeleteById(id);
    if (!project) {
      throw new NotFoundException('Project not found');
    }

    return { message: 'Project deleted successfully' };
  }

  private async validateProjectPayload(dto: CreateProjectDto) {
    await this.customersService.ensureActive(dto.customerId);

    const duplicate = await this.projectsRepository.existsByNameAndCustomer(
      dto.name,
      dto.customerId,
    );
    if (duplicate) {
      throw new BadRequestException('Project name must be unique for this customer');
    }

    this.validateDates(new Date(dto.startDate), dto.endDate ? new Date(dto.endDate) : null);
  }

  private validateDates(startDate: Date, endDate?: Date | null) {
    if (endDate && startDate > endDate) {
      throw new BadRequestException('Start date cannot be after end date');
    }
  }
}
