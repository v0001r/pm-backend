import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  buildPaginatedResult,
  normalizePagination,
} from '../../common/interfaces/pagination.interface';
import { ProjectMemberStatus, ProjectStatus } from '../../common/enums';
import { Customer, CustomerDocument } from '../../customers/schemas/customer.schema';
import { Project, ProjectDocument } from '../../projects/schemas/project.schema';
import { ProjectMember, ProjectMemberDocument } from '../../projects/schemas/project-member.schema';
import { Ticket, TicketDocument } from '../../tickets/schemas/ticket.schema';
import { UsersRepository } from '../repositories/users.repository';
import { serializeUser } from '../utils/user.serializer';

@Injectable()
export class UserOverviewService {
  constructor(
    private readonly usersRepository: UsersRepository,
    @InjectModel(ProjectMember.name) private readonly memberModel: Model<ProjectMemberDocument>,
    @InjectModel(Project.name) private readonly projectModel: Model<ProjectDocument>,
    @InjectModel(Ticket.name) private readonly ticketModel: Model<TicketDocument>,
    @InjectModel(Customer.name) private readonly customerModel: Model<CustomerDocument>,
  ) {}

  async getOverview(userId: string) {
    const user = await this.usersRepository.findInternalById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const memberProjects = await this.memberModel
      .find({ employeeId: userId, status: ProjectMemberStatus.ACTIVE })
      .select('projectId')
      .exec();
    const projectIds = memberProjects.map((m) => m.projectId);

    const [projects, tickets] = await Promise.all([
      projectIds.length
        ? this.projectModel.find({ _id: { $in: projectIds }, isDeleted: false }).exec()
        : Promise.resolve([] as ProjectDocument[]),
      this.ticketModel.find({ assignedTo: userId }).exec(),
    ]);

    const openProjects = projects.filter((p) => p.status === ProjectStatus.OPEN).length;
    const completedProjects = projects.filter((p) => p.status === ProjectStatus.COMPLETED).length;
    const pendingTickets = tickets.filter(
      (t) => !['Resolved', 'Closed'].includes(t.status),
    ).length;

    return {
      user: serializeUser(user),
      summary: {
        assignedProjects: projects.length,
        openProjects,
        completedProjects,
        pendingTickets,
      },
    };
  }

  async getProjects(
    userId: string,
    options: { page?: number; limit?: number; search?: string; status?: string } = {},
  ) {
    const user = await this.usersRepository.findInternalById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const memberProjects = await this.memberModel
      .find({ employeeId: userId, status: ProjectMemberStatus.ACTIVE })
      .select('projectId')
      .exec();
    const projectIds = memberProjects.map((m) => m.projectId);

    const { page, limit, skip } = normalizePagination(options);
    const filter: Record<string, unknown> = {
      _id: { $in: projectIds },
      isDeleted: false,
    };

    if (options.status) {
      filter.status = options.status;
    }
    if (options.search?.trim()) {
      filter.$or = [
        { name: { $regex: options.search.trim(), $options: 'i' } },
        { projectId: { $regex: options.search.trim(), $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.projectModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
      this.projectModel.countDocuments(filter).exec(),
    ]);

    const customerIds = [...new Set(items.map((p) => p.customerId.toString()))];
    const customers = await this.customerModel
      .find({ _id: { $in: customerIds } })
      .select('companyName name customerId')
      .exec();
    const customerMap = new Map(customers.map((c) => [c._id.toString(), c]));

    const enriched = items.map((project) => {
      const customer = customerMap.get(project.customerId.toString());
      return {
        _id: project._id.toString(),
        projectId: project.projectId,
        name: project.name,
        customerName: customer?.companyName ?? customer?.name ?? '',
        customerId: project.customerId.toString(),
        label: project.label ?? '',
        startDate: project.startDate,
        endDate: project.endDate,
        status: project.status,
      };
    });

    return buildPaginatedResult(enriched, total, page, limit);
  }
}
