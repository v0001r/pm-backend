import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import {
  AccountStatus,
  NotificationType,
  ProjectMemberStatus,
  Role,
} from '../../common/enums';
import { User, UserDocument } from '../../users/schemas/user.schema';
import { AssignProjectMemberDto, ProjectMemberQueryDto } from '../dto/project-member.dto';
import { NotificationsRepository } from '../repositories/notifications.repository';
import { ProjectMembersRepository } from '../repositories/project-members.repository';
import { ProjectTicketsRepository } from '../repositories/project-tickets.repository';
import { ProjectsRepository } from '../repositories/projects.repository';
import { TimesheetsRepository } from '../repositories/timesheets.repository';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivitiesService } from './project-activities.service';

@Injectable()
export class ProjectMembersService {
  constructor(
    private readonly membersRepository: ProjectMembersRepository,
    private readonly projectsRepository: ProjectsRepository,
    private readonly ticketsRepository: ProjectTicketsRepository,
    private readonly timesheetsRepository: TimesheetsRepository,
    private readonly notificationsRepository: NotificationsRepository,
    private readonly activitiesService: ProjectActivitiesService,
    private readonly accessService: ProjectAccessService,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  async findByProject(projectId: string, query: ProjectMemberQueryDto, user: AuthUser) {
    const project = await this.projectsRepository.findById(projectId);
    if (!project) {
      throw new NotFoundException('Project not found');
    }

    await this.accessService.assertCanView(projectId, user, project.customerId?.toString());
    return this.membersRepository.findPaginatedByProject(projectId, query);
  }

  async assign(projectId: string, dto: AssignProjectMemberDto, user: AuthUser) {
    if (user.role !== Role.ADMIN) {
      throw new ForbiddenException('Only administrators can assign project members');
    }

    const project = await this.projectsRepository.findById(projectId);
    if (!project) {
      throw new NotFoundException('Project not found');
    }

    const employee = await this.userModel.findOne({
      _id: dto.employeeId,
      role: { $in: [Role.ADMIN, Role.STAFF] },
      status: AccountStatus.ACTIVE,
      isDeleted: false,
    });

    if (!employee) {
      throw new BadRequestException('Only active employees can be assigned to a project');
    }

    const existing = await this.membersRepository.findByProjectAndEmployee(
      projectId,
      dto.employeeId,
    );
    if (existing) {
      throw new ConflictException('This employee is already assigned to this project.');
    }

    await this.validateHourAllocation(
      projectId,
      project.maxHours,
      dto.internalHours,
      dto.externalHours,
    );

    const member = await this.membersRepository.create({
      projectId,
      employeeId: dto.employeeId,
      internalHours: dto.internalHours,
      externalHours: dto.externalHours,
      assignedBy: user.id,
      status: ProjectMemberStatus.ACTIVE,
    });

    const snapshot = {
      employeeId: dto.employeeId,
      employeeName: employee.name,
      internalHours: dto.internalHours,
      externalHours: dto.externalHours,
    };

    await this.activitiesService.logMemberAdded(projectId, user.id, snapshot);

    await this.notificationsRepository.create({
      userId: dto.employeeId,
      title: 'Project assignment',
      message: `You have been assigned to project ${project.projectId} — ${project.name}.`,
      type: NotificationType.TICKET,
    });

    return member;
  }

  async remove(projectId: string, memberId: string, user: AuthUser) {
    if (user.role !== Role.ADMIN) {
      throw new ForbiddenException('Only administrators can remove project members');
    }

    const project = await this.projectsRepository.findById(projectId);
    if (!project) {
      throw new NotFoundException('Project not found');
    }

    const member = await this.membersRepository.findById(memberId);
    if (!member || member.projectId.toString() !== projectId) {
      throw new NotFoundException('Project member not found');
    }

    if (member.status === ProjectMemberStatus.REMOVED) {
      throw new BadRequestException('Member has already been removed');
    }

    const employeeId = member.employeeId.toString();

    const [pendingTickets, activeTimesheets] = await Promise.all([
      this.ticketsRepository.countPendingByProjectAndAssignee(projectId, employeeId),
      this.timesheetsRepository.countPendingByProjectAndEmployee(projectId, employeeId),
    ]);

    if (pendingTickets > 0) {
      throw new BadRequestException(
        'Cannot remove member with pending tickets assigned on this project',
      );
    }

    if (activeTimesheets > 0) {
      throw new BadRequestException(
        'Cannot remove member with active timesheets on this project',
      );
    }

    const employee = await this.userModel.findById(employeeId).select('name').exec();

    const removed = await this.membersRepository.markRemoved(memberId);
    const snapshot = {
      employeeId,
      employeeName: employee?.name ?? '',
      internalHours: member.internalHours,
      externalHours: member.externalHours,
    };

    await this.activitiesService.logMemberRemoved(projectId, user.id, snapshot);

    await this.notificationsRepository.create({
      userId: employeeId,
      title: 'Project assignment removed',
      message: `You have been removed from project ${project.projectId} — ${project.name}.`,
      type: NotificationType.TICKET,
    });

    return removed;
  }

  private async validateHourAllocation(
    projectId: string,
    maxHours: number,
    internalHours: number,
    externalHours: number,
  ) {
    if (internalHours < 0 || externalHours < 0) {
      throw new BadRequestException('Allocated hours cannot be negative');
    }

    const totals = await this.membersRepository.sumAllocatedHours(projectId);
    const nextTotal =
      totals.internalHours + totals.externalHours + internalHours + externalHours;

    if (nextTotal > maxHours) {
      throw new BadRequestException(
        'Total allocated member hours cannot exceed maximum project hours',
      );
    }
  }
}
