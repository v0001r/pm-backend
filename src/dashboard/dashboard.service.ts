import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Priority, TicketStatus } from '../common/enums';
import { Category, CategoryDocument } from '../categories/schemas/category.schema';
import { Ticket, TicketDocument } from '../tickets/schemas/ticket.schema';
import { serializeTicket } from '../tickets/utils/ticket.serializer';

type KpiMetric = { value: number; trend: number };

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

  async getAdminDashboard() {
    const now = new Date();
    const sevenDaysAgo = startOfDay(new Date(now.getTime() - 6 * 86400000));
    const previousWeekStart = startOfDay(new Date(now.getTime() - 13 * 86400000));
    const previousWeekEnd = endOfDay(new Date(now.getTime() - 7 * 86400000));
    const currentWeekStart = sevenDaysAgo;

    const closedStatuses = [TicketStatus.RESOLVED, TicketStatus.CLOSED, TicketStatus.CANCELLED];
    const highPriorities = [Priority.HIGH, Priority.CRITICAL, Priority.P1, Priority.P2];

    const [
      total,
      newCount,
      inProgress,
      assigned,
      resolved,
      closed,
      highPriority,
      overdue,
      createdCurrentWeek,
      createdPreviousWeek,
      newCurrentWeek,
      newPreviousWeek,
      inProgressCurrentWeek,
      inProgressPreviousWeek,
      assignedCurrentWeek,
      assignedPreviousWeek,
      resolvedCurrentWeek,
      resolvedPreviousWeek,
      closedCurrentWeek,
      closedPreviousWeek,
      highPriorityCurrentWeek,
      highPriorityPreviousWeek,
      overdueCurrentWeek,
      overduePreviousWeek,
      byStatus,
      byPriority,
      byCategory,
      recentTickets,
    ] = await Promise.all([
      this.ticketModel.countDocuments(this.baseFilter),
      this.ticketModel.countDocuments({ ...this.baseFilter, status: TicketStatus.NEW }),
      this.ticketModel.countDocuments({ ...this.baseFilter, status: TicketStatus.IN_PROGRESS }),
      this.ticketModel.countDocuments({ ...this.baseFilter, status: TicketStatus.ASSIGNED }),
      this.ticketModel.countDocuments({ ...this.baseFilter, status: TicketStatus.RESOLVED }),
      this.ticketModel.countDocuments({ ...this.baseFilter, status: TicketStatus.CLOSED }),
      this.ticketModel.countDocuments({ ...this.baseFilter, priority: { $in: highPriorities } }),
      this.ticketModel.countDocuments({
        ...this.baseFilter,
        status: { $nin: closedStatuses },
        dueAt: { $lt: now, $ne: null },
      }),
      this.countCreatedBetween(currentWeekStart, now),
      this.countCreatedBetween(previousWeekStart, previousWeekEnd),
      this.countCreatedBetween(currentWeekStart, now, { status: TicketStatus.NEW }),
      this.countCreatedBetween(previousWeekStart, previousWeekEnd, { status: TicketStatus.NEW }),
      this.countCreatedBetween(currentWeekStart, now, { status: TicketStatus.IN_PROGRESS }),
      this.countCreatedBetween(previousWeekStart, previousWeekEnd, { status: TicketStatus.IN_PROGRESS }),
      this.countCreatedBetween(currentWeekStart, now, { status: TicketStatus.ASSIGNED }),
      this.countCreatedBetween(previousWeekStart, previousWeekEnd, { status: TicketStatus.ASSIGNED }),
      this.countResolvedBetween(currentWeekStart, now),
      this.countResolvedBetween(previousWeekStart, previousWeekEnd),
      this.countCreatedBetween(currentWeekStart, now, { status: TicketStatus.CLOSED }),
      this.countCreatedBetween(previousWeekStart, previousWeekEnd, { status: TicketStatus.CLOSED }),
      this.countCreatedBetween(currentWeekStart, now, { priority: { $in: highPriorities } }),
      this.countCreatedBetween(previousWeekStart, previousWeekEnd, { priority: { $in: highPriorities } }),
      this.countOverdueCreatedBetween(currentWeekStart, now),
      this.countOverdueCreatedBetween(previousWeekStart, previousWeekEnd),
      this.aggregateByField('status'),
      this.aggregateByField('priority'),
      this.aggregateByCategory(),
      this.ticketModel
        .find(this.baseFilter)
        .sort({ updatedAt: -1 })
        .limit(6)
        .populate('clientId', 'name firstName lastName email company avatarHue')
        .populate('assignedTo', 'name firstName lastName email avatarHue')
        .populate('categoryId', 'name')
        .exec(),
    ]);

    const trend = await this.buildDailyTrend(now);

    const kpis: Record<string, KpiMetric> = {
      total: { value: total, trend: percentChange(createdCurrentWeek, createdPreviousWeek) },
      new: { value: newCount, trend: percentChange(newCurrentWeek, newPreviousWeek) },
      inProgress: { value: inProgress, trend: percentChange(inProgressCurrentWeek, inProgressPreviousWeek) },
      assigned: { value: assigned, trend: percentChange(assignedCurrentWeek, assignedPreviousWeek) },
      resolved: { value: resolved, trend: percentChange(resolvedCurrentWeek, resolvedPreviousWeek) },
      closed: { value: closed, trend: percentChange(closedCurrentWeek, closedPreviousWeek) },
      highPriority: { value: highPriority, trend: percentChange(highPriorityCurrentWeek, highPriorityPreviousWeek) },
      overdue: { value: overdue, trend: percentChange(overdueCurrentWeek, overduePreviousWeek) },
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
    };
  }

  private countCreatedBetween(from: Date, to: Date, extra: Record<string, unknown> = {}) {
    return this.ticketModel.countDocuments({
      ...this.baseFilter,
      ...extra,
      createdAt: { $gte: from, $lte: to },
    });
  }

  private countResolvedBetween(from: Date, to: Date) {
    return this.ticketModel.countDocuments({
      ...this.baseFilter,
      resolvedAt: { $gte: from, $lte: to },
    });
  }

  private countOverdueCreatedBetween(from: Date, to: Date) {
    return this.ticketModel.countDocuments({
      ...this.baseFilter,
      status: { $nin: [TicketStatus.RESOLVED, TicketStatus.CLOSED, TicketStatus.CANCELLED] },
      dueAt: { $lt: new Date(), $ne: null },
      createdAt: { $gte: from, $lte: to },
    });
  }

  private async buildDailyTrend(now: Date) {
    const days: { day: string; created: number; resolved: number }[] = [];

    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date(now);
      date.setDate(date.getDate() - offset);
      const from = startOfDay(date);
      const to = endOfDay(date);

      const [created, resolved] = await Promise.all([
        this.ticketModel.countDocuments({
          ...this.baseFilter,
          createdAt: { $gte: from, $lte: to },
        }),
        this.ticketModel.countDocuments({
          ...this.baseFilter,
          resolvedAt: { $gte: from, $lte: to },
        }),
      ]);

      days.push({
        day: date.toLocaleDateString('en-GB', { weekday: 'short' }),
        created,
        resolved,
      });
    }

    return days;
  }

  private async aggregateByField(field: 'status' | 'priority') {
    const rows = await this.ticketModel.aggregate<{ _id: string; value: number }>([
      { $match: this.baseFilter },
      { $group: { _id: `$${field}`, value: { $sum: 1 } } },
      { $sort: { value: -1 } },
    ]);

    return rows
      .filter((row) => row._id)
      .map((row) => ({ name: row._id, value: row.value }));
  }

  private async aggregateByCategory() {
    const rows = await this.ticketModel.aggregate<{ _id: unknown; value: number }>([
      { $match: this.baseFilter },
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
