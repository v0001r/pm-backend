import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  buildPaginatedResult,
  normalizePagination,
  PaginatedResult,
} from '../../common/interfaces/pagination.interface';
import { Priority, TicketStatus, ApprovalStatus } from '../../common/enums';
import { TicketQueryOptions } from '../interfaces/ticket-query.interface';
import { Ticket, TicketDocument } from '../schemas/ticket.schema';

@Injectable()
export class TicketsRepository {
  constructor(@InjectModel(Ticket.name) private readonly ticketModel: Model<TicketDocument>) {}

  create(data: Partial<Ticket>) {
    return this.ticketModel.create(data);
  }

  findById(id: string) {
    return this.ticketModel.findOne({ _id: id, isDeleted: false }).exec();
  }

  findByIdPopulated(id: string) {
    return this.ticketModel
      .findOne({ _id: id, isDeleted: false })
      .populate('clientId', 'name firstName lastName email company')
      .populate('requesterId', 'name firstName lastName email company')
      .populate('createdBy', 'name firstName lastName email')
      .populate('categoryId', 'name description')
      .populate('assignedTo', 'name firstName lastName email')
      .populate('assignmentGroupId', 'name code')
      .populate('projectId', 'projectId name status customerId')
      .populate('customerId', 'companyName customerId')
      .populate('milestoneId', 'name')
      .exec();
  }

  findAllPopulated(filter: Record<string, unknown> = {}) {
    return this.ticketModel
      .find({ ...filter, isDeleted: false })
      .populate('clientId', 'name firstName lastName email company')
      .populate('categoryId', 'name')
      .populate('assignedTo', 'name firstName lastName email')
      .populate('projectId', 'projectId name status')
      .sort({ lastActivityAt: -1, createdAt: -1 })
      .exec();
  }

  async findPaginated(
    filter: Record<string, unknown>,
    options: TicketQueryOptions = {},
  ): Promise<PaginatedResult<TicketDocument>> {
    const { page, limit, skip } = normalizePagination(options);
    const query = { ...filter, isDeleted: false };
    const sortField = options.sortBy ?? 'lastActivityAt';
    const sortOrder = options.sortOrder === 'asc' ? 1 : -1;

    const [items, total] = await Promise.all([
      this.ticketModel
        .find(query)
        .populate('clientId', 'name firstName lastName email company')
        .populate('categoryId', 'name')
        .populate('assignedTo', 'name firstName lastName email')
        .populate('projectId', 'projectId name status')
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.ticketModel.countDocuments(query).exec(),
    ]);

    return buildPaginatedResult(items, total, page, limit);
  }

  updateById(id: string, data: Partial<Ticket>) {
    return this.ticketModel
      .findOneAndUpdate({ _id: id, isDeleted: false }, data, { new: true, runValidators: true })
      .exec();
  }

  softDeleteById(id: string) {
    return this.ticketModel
      .findOneAndUpdate(
        { _id: id, isDeleted: false },
        { isDeleted: true, deletedAt: new Date() },
        { new: true },
      )
      .exec();
  }

  findPendingApprovalsExpired(before: Date) {
    return this.ticketModel
      .find({
        isDeleted: false,
        status: TicketStatus.RESOLVED,
        approvalStatus: ApprovalStatus.PENDING,
        approvalExpiresAt: { $lte: before },
      })
      .exec();
  }

  buildQueryFilter(options: TicketQueryOptions) {
    const filter: Record<string, unknown> = {};
    if (options.search?.trim()) {
      const term = options.search.trim();
      filter.$or = [
        { number: { $regex: term, $options: 'i' } },
        { subject: { $regex: term, $options: 'i' } },
        { title: { $regex: term, $options: 'i' } },
      ];
    }
    if (options.projectId) filter.projectId = new Types.ObjectId(options.projectId);
    if (options.customerId) filter.customerId = new Types.ObjectId(options.customerId);
    if (options.clientId) filter.clientId = new Types.ObjectId(options.clientId);
    if (options.categoryId) filter.categoryId = new Types.ObjectId(options.categoryId);
    if (options.priority) filter.priority = options.priority;
    if (options.status) filter.status = options.status;
    if (options.assignmentGroupId) filter.assignmentGroupId = new Types.ObjectId(options.assignmentGroupId);
    if (options.unassigned) {
      filter.assignedTo = null;
    } else if (options.assignedTo) {
      filter.assignedTo = new Types.ObjectId(options.assignedTo);
    }
    if (options.createdBy) filter.createdBy = new Types.ObjectId(options.createdBy);
    if (options.createdFrom || options.createdTo) {
      const range: Record<string, Date> = {};
      if (options.createdFrom) range.$gte = new Date(options.createdFrom);
      if (options.createdTo) range.$lte = new Date(options.createdTo);
      filter.createdAt = range;
    }
    if (options.lastActivityFrom || options.lastActivityTo) {
      const range: Record<string, Date> = {};
      if (options.lastActivityFrom) range.$gte = new Date(options.lastActivityFrom);
      if (options.lastActivityTo) range.$lte = new Date(options.lastActivityTo);
      filter.lastActivityAt = range;
    }
    if (options.tag) filter.tags = options.tag;
    return filter;
  }
}
