import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { Role } from '../../common/enums';
import { User, UserDocument } from '../../users/schemas/user.schema';
import { QueryProjectsDto } from '../dto/query-projects.dto';
import { ProjectQueryOptions } from '../interfaces/project-query.interface';
import { ProjectMembersRepository } from '../repositories/project-members.repository';

@Injectable()
export class ProjectAccessService {
  constructor(
    private readonly membersRepository: ProjectMembersRepository,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  assertCanCreate(user: AuthUser) {
    if (user.role !== Role.ADMIN && user.role !== Role.STAFF) {
      throw new ForbiddenException('You do not have permission to create projects');
    }
  }

  assertAdmin(user: AuthUser) {
    if (user.role !== Role.ADMIN) {
      throw new ForbiddenException('Only administrators can perform this action');
    }
  }

  async applyAccessScope(query: QueryProjectsDto, user: AuthUser): Promise<ProjectQueryOptions> {
    const options: ProjectQueryOptions = {
      page: query.page,
      limit: query.limit,
      search: query.search,
      label: query.label,
      status: query.status,
      customerId: query.customerId,
      deadline: query.deadline,
      endDateFrom: query.endDateFrom ? new Date(query.endDateFrom) : undefined,
      endDateTo: query.endDateTo ? new Date(query.endDateTo) : undefined,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    };

    if (user.role === Role.ADMIN) {
      return options;
    }

    if (user.role === Role.STAFF) {
      if (!query.unscoped) {
        const projectIds = await this.membersRepository.findProjectIdsByEmployee(user.id);
        options.projectIds = projectIds.map((id) => id.toString());
      }
      return options;
    }

    if (user.role === Role.CLIENT) {
      const dbUser = await this.userModel.findById(user.id).select('customerId').exec();
      options.customerIds = dbUser?.customerId ? [dbUser.customerId.toString()] : [];
      return options;
    }

    throw new ForbiddenException('Access denied');
  }

  async assertCanView(projectId: string, user: AuthUser, customerId?: string) {
    if (user.role === Role.ADMIN) {
      return;
    }

    if (user.role === Role.STAFF) {
      const isMember = await this.membersRepository.isActiveMember(projectId, user.id);
      if (!isMember) {
        throw new ForbiddenException('You do not have access to this project');
      }
      return;
    }

    if (user.role === Role.CLIENT) {
      const dbUser = await this.userModel.findById(user.id).select('customerId').exec();
      if (!dbUser?.customerId || dbUser.customerId.toString() !== customerId) {
        throw new ForbiddenException('You do not have access to this project');
      }
      return;
    }

    throw new ForbiddenException('Access denied');
  }

  async assertCanManage(projectId: string, user: AuthUser) {
    if (user.role === Role.ADMIN) {
      return;
    }

    if (user.role === Role.STAFF) {
      const isMember = await this.membersRepository.isActiveMember(projectId, user.id);
      if (!isMember) {
        throw new ForbiddenException('You do not have permission to update this project');
      }
      return;
    }

    throw new ForbiddenException('You do not have permission to update this project');
  }
}
