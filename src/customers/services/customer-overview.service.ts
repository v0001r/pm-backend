import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  buildPaginatedResult,
  normalizePagination,
} from '../../common/interfaces/pagination.interface';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { TicketStatus } from '../../common/enums';
import { Project, ProjectDocument } from '../../projects/schemas/project.schema';
import { Ticket, TicketDocument } from '../../tickets/schemas/ticket.schema';
import { QueryCustomerProjectsDto } from '../dto/query-customers.dto';
import { CustomersRepository } from '../repositories/customers.repository';
import { CustomerStatsRepository } from '../repositories/customer-stats.repository';
import { CustomerActivitiesRepository } from '../repositories/customer-activities.repository';
import { serializeCustomer } from '../utils/customer.serializer';

@Injectable()
export class CustomerOverviewService {
  constructor(
    private readonly customersRepository: CustomersRepository,
    private readonly statsRepository: CustomerStatsRepository,
    private readonly activitiesRepository: CustomerActivitiesRepository,
    @InjectModel(Project.name) private readonly projectModel: Model<ProjectDocument>,
    @InjectModel(Ticket.name) private readonly ticketModel: Model<TicketDocument>,
  ) {}

  async getOverview(customerId: string) {
    const customer = await this.customersRepository.findById(customerId);
    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    const [totalProjects, totalTickets, openTickets, closedTickets] = await Promise.all([
      this.statsRepository.countProjects(customerId),
      this.statsRepository.countTickets(customerId),
      this.statsRepository.countOpenTickets(customerId),
      this.statsRepository.countClosedTickets(customerId),
    ]);

    return {
      customer: serializeCustomer(customer),
      summary: {
        totalProjects,
        totalTickets,
        openTickets,
        closedTickets,
      },
    };
  }

  async getProjects(customerId: string, query: QueryCustomerProjectsDto) {
    await this.ensureCustomer(customerId);
    const { page, limit, skip } = normalizePagination(query);

    const filter = { customerId, isDeleted: false };
    const [items, total] = await Promise.all([
      this.projectModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
      this.projectModel.countDocuments(filter),
    ]);

    return buildPaginatedResult(items, total, page, limit);
  }

  async getTickets(customerId: string, query: QueryCustomerProjectsDto) {
    await this.ensureCustomer(customerId);
    const { page, limit, skip } = normalizePagination(query);

    const projects = await this.projectModel
      .find({ customerId, isDeleted: false })
      .select('_id')
      .exec();
    const projectIds = projects.map((p) => p._id);

    if (!projectIds.length) {
      return buildPaginatedResult([], 0, page, limit);
    }

    const filter = { projectId: { $in: projectIds } };
    const [items, total] = await Promise.all([
      this.ticketModel
        .find(filter)
        .populate('categoryId', 'name')
        .populate('clientId', 'name firstName lastName email')
        .populate('projectId', 'projectId name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.ticketModel.countDocuments(filter),
    ]);

    return buildPaginatedResult(items, total, page, limit);
  }

  async getActivities(customerId: string, limit = 20) {
    await this.ensureCustomer(customerId);
    return this.activitiesRepository.findByCustomerId(customerId, limit);
  }

  async getPortalDashboard(user: AuthUser) {
    if (!user.customerId) {
      return {
        summary: {
          totalTickets: 0,
          openTickets: 0,
          inProgress: 0,
          resolved: 0,
          closed: 0,
        },
        recentTickets: [],
        recentActivities: [],
      };
    }

    const customerId = user.customerId;
    const projects = await this.projectModel
      .find({ customerId, isDeleted: false })
      .select('_id')
      .exec();
    const projectIds = projects.map((p) => p._id);

    let ticketFilter: Record<string, unknown> = { clientId: user.id };
    if (projectIds.length) {
      ticketFilter = {
        $or: [{ clientId: user.id }, { projectId: { $in: projectIds } }],
      };
    }

    const [totalTickets, openTickets, inProgress, resolved, closed, recentTickets, recentActivities] =
      await Promise.all([
        this.ticketModel.countDocuments(ticketFilter),
        this.ticketModel.countDocuments({
          ...ticketFilter,
          status: { $nin: [TicketStatus.RESOLVED, TicketStatus.CLOSED] },
        }),
        this.ticketModel.countDocuments({ ...ticketFilter, status: TicketStatus.IN_PROGRESS }),
        this.ticketModel.countDocuments({ ...ticketFilter, status: TicketStatus.RESOLVED }),
        this.ticketModel.countDocuments({ ...ticketFilter, status: TicketStatus.CLOSED }),
        this.ticketModel
          .find(ticketFilter)
          .sort({ updatedAt: -1 })
          .limit(6)
          .populate('categoryId', 'name')
          .populate('projectId', 'projectId name')
          .exec(),
        this.activitiesRepository.findByCustomerId(customerId, 10),
      ]);

    return {
      summary: { totalTickets, openTickets, inProgress, resolved, closed },
      recentTickets,
      recentActivities,
    };
  }

  private async ensureCustomer(customerId: string) {
    const customer = await this.customersRepository.findById(customerId);
    if (!customer) {
      throw new NotFoundException('Customer not found');
    }
    return customer;
  }
}
