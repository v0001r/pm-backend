import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Priority, Role, TicketStatus } from '../common/enums';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { Category, CategoryDocument } from '../categories/schemas/category.schema';
import { Ticket, TicketDocument } from '../tickets/schemas/ticket.schema';
import { serializeTicket } from '../tickets/utils/ticket.serializer';
import { DashboardQueryDto } from './dto/dashboard-query.dto';

type KpiMetric = { value: number; trend: number };

type DateRange = {
  from: Date;
  to: Date;
  previousFrom: Date;
  previousTo: Date;
};

function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function percentChange(current: number, previous: number) {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

@Injectable()
export class DashboardService {
  private readonly baseFilter = { isDeleted: false };

  constructor(
    @InjectModel(Ticket.name) private readonly ticketModel: Model<TicketDocument>,
    @InjectModel(Category.name) private readonly categoryModel: Model<CategoryDocument>,
  ) {}

  async getAdminDashboard(query: DashboardQueryDto = {}, user?: AuthUser) {
    const entityFilter = this.buildEntityFilter(query, user);
    const range = this.resolveDateRange(query);

    const closedStatuses = [TicketStatus.RESOLVED, TicketStatus.CLOSED, TicketStatus.CANCELLED];
    const highPriorities = [Priority.HIGH, Priority.CRITICAL, Priority.P1, Priority.P2];

    const currentFilter = this.withCreatedAtRange(entityFilter, range.from, range.to);
    const previousFilter = this.withCreatedAtRange(entityFilter, range.previousFrom, range.previousTo);

    const [
      total,
      newCount,
      inProgress,
      assigned,
      resolved,
      closed,
      highPriority,
      overdue,
      createdCurrentPeriod,
      createdPreviousPeriod,
      newCurrentPeriod,
      newPreviousPeriod,
      inProgressCurrentPeriod,
      inProgressPreviousPeriod,
      assignedCurrentPeriod,
      assignedPreviousPeriod,
      resolvedCurrentPeriod,
      resolvedPreviousPeriod,
      closedCurrentPeriod,
      closedPreviousPeriod,
      highPriorityCurrentPeriod,
      highPriorityPreviousPeriod,
      overdueCurrentPeriod,
      overduePreviousPeriod,
      byStatus,
      byPriority,
      byCategory,
      recentTickets,
    ] = await Promise.all([
      this.ticketModel.countDocuments(currentFilter),
      this.ticketModel.countDocuments({ ...currentFilter, status: TicketStatus.NEW }),
      this.ticketModel.countDocuments({ ...currentFilter, status: TicketStatus.IN_PROGRESS }),
      this.ticketModel.countDocuments({ ...currentFilter, status: TicketStatus.ASSIGNED }),
      this.ticketModel.countDocuments({ ...currentFilter, status: TicketStatus.RESOLVED }),
      this.ticketModel.countDocuments({ ...currentFilter, status: TicketStatus.CLOSED }),
      this.ticketModel.countDocuments({ ...currentFilter, priority: { $in: highPriorities } }),
      this.ticketModel.countDocuments({
        ...currentFilter,
        status: { $nin: closedStatuses },
        dueAt: { $lt: new Date(), $ne: null },
      }),
      this.ticketModel.countDocuments(currentFilter),
      this.ticketModel.countDocuments(previousFilter),
      this.ticketModel.countDocuments({ ...currentFilter, status: TicketStatus.NEW }),
      this.ticketModel.countDocuments({ ...previousFilter, status: TicketStatus.NEW }),
      this.ticketModel.countDocuments({ ...currentFilter, status: TicketStatus.IN_PROGRESS }),
      this.ticketModel.countDocuments({ ...previousFilter, status: TicketStatus.IN_PROGRESS }),
      this.ticketModel.countDocuments({ ...currentFilter, status: TicketStatus.ASSIGNED }),
      this.ticketModel.countDocuments({ ...previousFilter, status: TicketStatus.ASSIGNED }),
      this.ticketModel.countDocuments({ ...currentFilter, status: TicketStatus.RESOLVED }),
      this.ticketModel.countDocuments({ ...previousFilter, status: TicketStatus.RESOLVED }),
      this.ticketModel.countDocuments({ ...currentFilter, status: TicketStatus.CLOSED }),
      this.ticketModel.countDocuments({ ...previousFilter, status: TicketStatus.CLOSED }),
      this.ticketModel.countDocuments({ ...currentFilter, priority: { $in: highPriorities } }),
      this.ticketModel.countDocuments({ ...previousFilter, priority: { $in: highPriorities } }),
      this.ticketModel.countDocuments({
        ...currentFilter,
        status: { $nin: closedStatuses },
        dueAt: { $lt: new Date(), $ne: null },
      }),
      this.ticketModel.countDocuments({
        ...previousFilter,
        status: { $nin: closedStatuses },
        dueAt: { $lt: range.previousTo, $ne: null },
      }),
      this.aggregateByField('status', currentFilter),
      this.aggregateByField('priority', currentFilter),
      this.aggregateByCategory(currentFilter),
      this.ticketModel
        .find(currentFilter)
        .sort({ updatedAt: -1 })
        .limit(6)
        .populate('clientId', 'name firstName lastName email company avatarHue')
        .populate('assignedTo', 'name firstName lastName email avatarHue')
        .populate('categoryId', 'name')
        .exec(),
    ]);

    const trend = await this.buildDailyTrend(range, entityFilter);

    const kpis: Record<string, KpiMetric> = {
      total: { value: total, trend: percentChange(createdCurrentPeriod, createdPreviousPeriod) },
      new: { value: newCount, trend: percentChange(newCurrentPeriod, newPreviousPeriod) },
      inProgress: { value: inProgress, trend: percentChange(inProgressCurrentPeriod, inProgressPreviousPeriod) },
      assigned: { value: assigned, trend: percentChange(assignedCurrentPeriod, assignedPreviousPeriod) },
      resolved: { value: resolved, trend: percentChange(resolvedCurrentPeriod, resolvedPreviousPeriod) },
      closed: { value: closed, trend: percentChange(closedCurrentPeriod, closedPreviousPeriod) },
      highPriority: { value: highPriority, trend: percentChange(highPriorityCurrentPeriod, highPriorityPreviousPeriod) },
      overdue: { value: overdue, trend: percentChange(overdueCurrentPeriod, overduePreviousPeriod) },
    };

    return {
      kpis,
      charts: {
        trend,
        byStatus,
        byPriority,
        byCategory,
      },
      recentTickets: recentTickets.map(serializeTicket),
      filters: {
        dateFrom: range.from.toISOString(),
        dateTo: range.to.toISOString(),
      },
    };
  }

  private buildEntityFilter(query: DashboardQueryDto, user?: AuthUser): Record<string, unknown> {
    const filter: Record<string, unknown> = { ...this.baseFilter };

    if (user?.role === Role.STAFF) {
      Object.assign(filter, {
        $or: [
          { assignedTo: new Types.ObjectId(user.id) },
          { createdBy: new Types.ObjectId(user.id) },
        ],
      });
    }

    if (query.customerId) {
      filter.customerId = new Types.ObjectId(query.customerId);
    }
    if (query.projectId) {
      filter.projectId = new Types.ObjectId(query.projectId);
    }
    if (query.assignedTo) {
      filter.assignedTo = new Types.ObjectId(query.assignedTo);
    }

    return filter;
  }

  private resolveDateRange(query: DashboardQueryDto): DateRange {
    const now = new Date();
    const to = query.dateTo ? endOfDay(new Date(query.dateTo)) : endOfDay(now);
    const from = query.dateFrom ? startOfDay(new Date(query.dateFrom)) : startOfDay(new Date(to.getTime() - 6 * 86400000));

    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      throw new BadRequestException('Invalid date range');
    }
    if (from > to) {
      throw new BadRequestException('dateFrom must be on or before dateTo');
    }

    const rangeMs = to.getTime() - from.getTime();
    const previousTo = endOfDay(new Date(from.getTime() - 86400000));
    const previousFrom = startOfDay(new Date(previousTo.getTime() - rangeMs));

    return { from, to, previousFrom, previousTo };
  }

  private withCreatedAtRange(
    filter: Record<string, unknown>,
    from: Date,
    to: Date,
  ): Record<string, unknown> {
    return {
      ...filter,
      createdAt: { $gte: from, $lte: to },
    };
  }

  private async buildDailyTrend(range: DateRange, entityFilter: Record<string, unknown>) {
    const days: { day: string; created: number; resolved: number }[] = [];
    const cursor = startOfDay(range.from);
    const end = startOfDay(range.to);

    while (cursor <= end) {
      const from = startOfDay(cursor);
      const to = endOfDay(cursor);

      const [created, resolved] = await Promise.all([
        this.ticketModel.countDocuments(this.withCreatedAtRange(entityFilter, from, to)),
        this.ticketModel.countDocuments({
          ...entityFilter,
          resolvedAt: { $gte: from, $lte: to },
        }),
      ]);

      days.push({
        day: cursor.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }),
        created,
        resolved,
      });

      cursor.setDate(cursor.getDate() + 1);
    }

    return days;
  }

  private async aggregateByField(field: 'status' | 'priority', filter: Record<string, unknown>) {
    const rows = await this.ticketModel.aggregate<{ _id: string; value: number }>([
      { $match: filter },
      { $group: { _id: `$${field}`, value: { $sum: 1 } } },
      { $sort: { value: -1 } },
    ]);

    return rows
      .filter((row) => row._id)
      .map((row) => ({ name: row._id, value: row.value }));
  }

  private async aggregateByCategory(filter: Record<string, unknown>) {
    const rows = await this.ticketModel.aggregate<{ _id: unknown; value: number }>([
      { $match: filter },
      { $group: { _id: '$categoryId', value: { $sum: 1 } } },
      { $sort: { value: -1 } },
    ]);

    const categoryIds = rows
      .map((row) => row._id)
      .filter((id): id is Types.ObjectId => id instanceof Types.ObjectId)
      .map((id) => id);
    const categories = await this.categoryModel
      .find({ _id: { $in: categoryIds } })
      .select('name')
      .lean()
      .exec();
    const nameById = new Map(categories.map((c) => [String(c._id), c.name]));

    return rows
      .filter((row) => row._id)
      .map((row) => ({
        name: nameById.get(String(row._id)) ?? 'Unknown',
        value: row.value,
      }));
  }
}
