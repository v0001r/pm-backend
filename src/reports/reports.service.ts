import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Category, CategoryDocument } from '../categories/schemas/category.schema';
import { Customer, CustomerDocument } from '../customers/schemas/customer.schema';
import { Priority, Role, SlaCycleStatus, TicketActivityAction, TicketStatus, AccountStatus } from '../common/enums';
import { Project, ProjectDocument } from '../projects/schemas/project.schema';
import { TicketSlaCycle, TicketSlaCycleDocument } from '../sla/schemas/ticket-sla-cycle.schema';
import { TicketActivity, TicketActivityDocument } from '../tickets/schemas/ticket-activity.schema';
import { Ticket, TicketDocument } from '../tickets/schemas/ticket.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import {
  ReportExportSection,
  ReportGranularity,
  ReportsExportQueryDto,
  ReportsQueryDto,
} from './dto/reports-query.dto';
import {
  endOfDay,
  formatDurationMinutes,
  percentChange,
  percentile,
  resolveDateRange,
  startOfDay,
  type DateRange,
} from './utils/reports-date.util';
import {
  backlogTicketFilter,
  buildEntityFilter,
  CLOSED_STATUSES,
  openTicketFilter,
  OPEN_STATUSES,
  priorityLabel,
  withClosedAtRange,
  withCreatedAtRange,
  withResolvedAtRange,
} from './utils/reports-filter.util';

type KpiMetric = { value: number; trend?: number | null; formatted?: string | null };
type TicketLean = Ticket & { _id: Types.ObjectId; createdAt?: Date; updatedAt?: Date };

function ticketFieldValue(ticket: TicketLean, field: string): unknown {
  return (ticket as unknown as Record<string, unknown>)[field];
}

const WORKLOAD_HEALTHY_MAX = 9;
const WORKLOAD_BUSY_MAX = 19;

const AGING_BUCKETS = [
  { key: '0-4h', label: '0–4 hours', minMs: 0, maxMs: 4 * 3600000 },
  { key: '4-8h', label: '4–8 hours', minMs: 4 * 3600000, maxMs: 8 * 3600000 },
  { key: '8-24h', label: '8–24 hours', minMs: 8 * 3600000, maxMs: 24 * 3600000 },
  { key: '1-3d', label: '1–3 days', minMs: 24 * 3600000, maxMs: 3 * 86400000 },
  { key: '3-7d', label: '3–7 days', minMs: 3 * 86400000, maxMs: 7 * 86400000 },
  { key: '7-14d', label: '7–14 days', minMs: 7 * 86400000, maxMs: 14 * 86400000 },
  { key: '14d+', label: '14+ days', minMs: 14 * 86400000, maxMs: null },
] as const;

@Injectable()
export class ReportsService {
  constructor(
    @InjectModel(Ticket.name) private readonly ticketModel: Model<TicketDocument>,
    @InjectModel(TicketSlaCycle.name) private readonly slaCycleModel: Model<TicketSlaCycleDocument>,
    @InjectModel(TicketActivity.name) private readonly activityModel: Model<TicketActivityDocument>,
    @InjectModel(Category.name) private readonly categoryModel: Model<CategoryDocument>,
    @InjectModel(Customer.name) private readonly customerModel: Model<CustomerDocument>,
    @InjectModel(Project.name) private readonly projectModel: Model<ProjectDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  async getOverview(query: ReportsQueryDto) {
    const entityFilter = buildEntityFilter(query);
    const range = this.resolveRange(query);
    const currentCreated = withCreatedAtRange(entityFilter, range.from, range.to);
    const previousCreated = withCreatedAtRange(entityFilter, range.previousFrom, range.previousTo);

    const [
      totalCurrent,
      totalPrevious,
      resolvedCurrent,
      resolvedPrevious,
      closedCurrent,
      reopenedCurrent,
      reopenedPrevious,
      escalationsCurrent,
      escalationsPrevious,
      openCount,
      backlogCount,
      overdueCount,
      unassignedCount,
      slaMetrics,
      agingTickets,
      statusCounts,
      peakHours,
      peakDays,
    ] = await Promise.all([
      this.ticketModel.countDocuments(currentCreated),
      this.ticketModel.countDocuments(previousCreated),
      this.ticketModel.countDocuments(withResolvedAtRange(entityFilter, range.from, range.to)),
      this.ticketModel.countDocuments(withResolvedAtRange(entityFilter, range.previousFrom, range.previousTo)),
      this.ticketModel.countDocuments(withClosedAtRange(entityFilter, range.from, range.to)),
      this.countReopenedInRange(entityFilter, range.from, range.to),
      this.countReopenedInRange(entityFilter, range.previousFrom, range.previousTo),
      this.ticketModel.countDocuments({ ...currentCreated, tags: 'escalated' }),
      this.ticketModel.countDocuments({ ...previousCreated, tags: 'escalated' }),
      this.ticketModel.countDocuments(openTicketFilter(entityFilter)),
      this.ticketModel.countDocuments(backlogTicketFilter(entityFilter)),
      this.ticketModel.countDocuments({
        ...backlogTicketFilter(entityFilter),
        dueAt: { $lt: new Date(), $ne: null },
      }),
      this.ticketModel.countDocuments({
        ...backlogTicketFilter(entityFilter),
        assignedTo: null,
      }),
      this.computeSlaMetrics(entityFilter, range),
      this.ticketModel
        .find(backlogTicketFilter(entityFilter))
        .select('createdAt')
        .lean()
        .exec(),
      this.aggregateStatusCounts(entityFilter),
      this.aggregatePeakHours(currentCreated),
      this.aggregatePeakDays(currentCreated),
    ]);

    const resolutionRate =
      totalCurrent > 0 ? Math.round((resolvedCurrent / totalCurrent) * 1000) / 10 : 0;

    const createdVsResolved = {
      created: totalCurrent,
      resolved: resolvedCurrent,
      netChange: totalCurrent - resolvedCurrent,
    };

    const trend = await this.buildVolumeTrend(
      range,
      entityFilter,
      query.granularity ?? ReportGranularity.DAILY,
    );

    const aging = this.buildAgingBuckets(agingTickets as { createdAt?: Date }[]);
    const statusFunnel = this.buildStatusFunnel(statusCounts);

    return {
      kpis: {
        totalTickets: this.kpi(totalCurrent, percentChange(totalCurrent, totalPrevious)),
        openTickets: { value: openCount },
        backlog: { value: backlogCount },
        resolvedTickets: this.kpi(resolvedCurrent, percentChange(resolvedCurrent, resolvedPrevious)),
        resolutionRate: { value: resolutionRate, formatted: `${resolutionRate}%` },
        slaCompliance: this.kpi(
          slaMetrics.complianceRate,
          slaMetrics.complianceTrend,
          `${slaMetrics.complianceRate}%`,
        ),
        slaBreaches: this.kpi(slaMetrics.breaches, slaMetrics.breachesTrend),
        avgFirstResponse: this.kpi(
          slaMetrics.avgFirstResponseMinutes ?? 0,
          slaMetrics.avgFirstResponseTrend,
          formatDurationMinutes(slaMetrics.avgFirstResponseMinutes),
        ),
        avgResolutionTime: this.kpi(
          slaMetrics.avgResolutionMinutes ?? 0,
          slaMetrics.avgResolutionTrend,
          formatDurationMinutes(slaMetrics.avgResolutionMinutes),
        ),
        reopenedTickets: this.kpi(reopenedCurrent, percentChange(reopenedCurrent, reopenedPrevious)),
        escalations: this.kpi(escalationsCurrent, percentChange(escalationsCurrent, escalationsPrevious)),
      },
      createdVsResolved,
      volumeTrend: trend,
      backlog: {
        current: backlogCount,
        open: openCount,
        overdue: overdueCount,
        unassigned: unassignedCount,
        aging,
      },
      statusFunnel,
      peakHours: peakHours.length >= 3 ? peakHours : null,
      peakDays: peakDays.length >= 2 ? peakDays : null,
      filters: {
        dateFrom: range.from.toISOString(),
        dateTo: range.to.toISOString(),
      },
    };
  }

  async getTicketAnalytics(query: ReportsQueryDto) {
    const entityFilter = buildEntityFilter(query);
    const range = this.resolveRange(query);
    const granularity = query.granularity ?? ReportGranularity.DAILY;

    const trend = await this.buildVolumeTrend(range, entityFilter, granularity, true);
    const createdCurrent = withCreatedAtRange(entityFilter, range.from, range.to);
    const resolvedCurrent = withResolvedAtRange(entityFilter, range.from, range.to);
    const closedCurrent = withClosedAtRange(entityFilter, range.from, range.to);

    const [created, resolved, closed, reopened] = await Promise.all([
      this.ticketModel.countDocuments(createdCurrent),
      this.ticketModel.countDocuments(resolvedCurrent),
      this.ticketModel.countDocuments(closedCurrent),
      this.countReopenedInRange(entityFilter, range.from, range.to),
    ]);

    return {
      summary: { created, resolved, closed, reopened, netChange: created - resolved },
      trend,
      filters: { dateFrom: range.from.toISOString(), dateTo: range.to.toISOString() },
    };
  }

  async getSlaReport(query: ReportsQueryDto) {
    const entityFilter = buildEntityFilter(query);
    const range = this.resolveRange(query);
    const slaMetrics = await this.computeSlaMetrics(entityFilter, range, true);

    const breachTickets = await this.getSlaBreachTable(entityFilter, range, 50);
    const trend = await this.buildSlaTrend(range, entityFilter);

    return {
      metrics: {
        slaCompliance: slaMetrics.complianceRate,
        slaBreaches: slaMetrics.breaches,
        responseCompliance: slaMetrics.responseComplianceRate,
        resolutionCompliance: slaMetrics.resolutionComplianceRate,
        avgFirstResponseMinutes: slaMetrics.avgFirstResponseMinutes,
        avgFirstResponseFormatted: formatDurationMinutes(slaMetrics.avgFirstResponseMinutes),
        medianFirstResponseMinutes: slaMetrics.medianFirstResponseMinutes,
        medianFirstResponseFormatted: formatDurationMinutes(slaMetrics.medianFirstResponseMinutes),
        avgResolutionMinutes: slaMetrics.avgResolutionMinutes,
        avgResolutionFormatted: formatDurationMinutes(slaMetrics.avgResolutionMinutes),
        medianResolutionMinutes: slaMetrics.medianResolutionMinutes,
        medianResolutionFormatted: formatDurationMinutes(slaMetrics.medianResolutionMinutes),
        p90ResponseMinutes: slaMetrics.p90ResponseMinutes,
        p95ResponseMinutes: slaMetrics.p95ResponseMinutes,
        p90ResolutionMinutes: slaMetrics.p90ResolutionMinutes,
        p95ResolutionMinutes: slaMetrics.p95ResolutionMinutes,
      },
      trend,
      breachesByPriority: await this.breachBreakdown(entityFilter, range, 'priority'),
      breachesByCategory: await this.breachBreakdown(entityFilter, range, 'category'),
      breachesByAgent: await this.breachBreakdown(entityFilter, range, 'agent'),
      breachesByCustomer: await this.breachBreakdown(entityFilter, range, 'customer'),
      breachesByProject: await this.breachBreakdown(entityFilter, range, 'project'),
      breachTable: breachTickets,
      filters: { dateFrom: range.from.toISOString(), dateTo: range.to.toISOString() },
    };
  }

  async getAgentPerformance(query: ReportsQueryDto) {
    const entityFilter = buildEntityFilter(query);
    const range = this.resolveRange(query);
    const agents = await this.userModel
      .find({ role: { $in: [Role.STAFF, Role.ADMIN] }, status: AccountStatus.ACTIVE })
      .select('name firstName lastName email avatarHue')
      .lean()
      .exec();

    const rows = await Promise.all(
      agents.map(async (agent) => {
        const agentId = agent._id;
        const base = { ...entityFilter, assignedTo: agentId };
        const periodFilter = withCreatedAtRange(base, range.from, range.to);

        const [assigned, open, inProgress, resolved, closed, reopened, escalations, slaData, responseTimes, resolutionTimes] =
          await Promise.all([
            this.ticketModel.countDocuments(periodFilter),
            this.ticketModel.countDocuments({ ...base, status: { $in: OPEN_STATUSES } }),
            this.ticketModel.countDocuments({ ...base, status: TicketStatus.IN_PROGRESS }),
            this.ticketModel.countDocuments({ ...base, status: TicketStatus.RESOLVED }),
            this.ticketModel.countDocuments({ ...base, status: TicketStatus.CLOSED }),
            this.countReopenedForAgent(agentId, entityFilter, range),
            this.ticketModel.countDocuments({ ...periodFilter, tags: 'escalated' }),
            this.computeAgentSlaCompliance(agentId, entityFilter, range),
            this.avgFirstResponseForAgent(agentId, entityFilter, range),
            this.avgResolutionForAgent(agentId, entityFilter, range),
          ]);

        const workload = this.workloadLevel(open);

        return {
          agentId: String(agentId),
          name: this.userDisplayName(agent),
          assigned,
          open,
          inProgress,
          resolved,
          closed,
          slaPercent: slaData.complianceRate,
          avgFirstResponseMinutes: responseTimes.avg,
          avgFirstResponseFormatted: formatDurationMinutes(responseTimes.avg),
          avgResolutionMinutes: resolutionTimes.avg,
          avgResolutionFormatted: formatDurationMinutes(resolutionTimes.avg),
          reopened,
          escalations,
          workload,
        };
      }),
    );

    return {
      agents: rows.filter((r) => r.assigned > 0 || r.open > 0).sort((a, b) => b.open - a.open),
      filters: { dateFrom: range.from.toISOString(), dateTo: range.to.toISOString() },
    };
  }

  async getWorkload(query: ReportsQueryDto) {
    const entityFilter = buildEntityFilter(query);
    const agents = await this.userModel
      .find({ role: { $in: [Role.STAFF, Role.ADMIN] }, status: AccountStatus.ACTIVE })
      .select('name firstName lastName')
      .lean()
      .exec();

    const rows = await Promise.all(
      agents.map(async (agent) => {
        const base = { ...entityFilter, assignedTo: agent._id };
        const [open, slaBreaches] = await Promise.all([
          this.ticketModel.countDocuments({ ...base, status: { $in: OPEN_STATUSES } }),
          this.countAgentSlaBreaches(agent._id, entityFilter),
        ]);
        return {
          agentId: String(agent._id),
          name: this.userDisplayName(agent),
          open,
          slaBreaches,
          workload: this.workloadLevel(open),
        };
      }),
    );

    const unassigned = await this.ticketModel.countDocuments({
      ...backlogTicketFilter(entityFilter),
      assignedTo: null,
    });

    const grouped = {
      healthy: rows.filter((r) => r.workload === 'Healthy'),
      busy: rows.filter((r) => r.workload === 'Busy'),
      overloaded: rows.filter((r) => r.workload === 'Overloaded'),
    };

    return {
      agents: rows.sort((a, b) => b.open - a.open),
      grouped,
      unassigned,
      thresholds: { healthyMax: WORKLOAD_HEALTHY_MAX, busyMax: WORKLOAD_BUSY_MAX },
      filters: { dateFrom: new Date().toISOString(), dateTo: new Date().toISOString() },
    };
  }

  async getCustomerAnalytics(query: ReportsQueryDto) {
    const entityFilter = buildEntityFilter(query);
    const range = this.resolveRange(query);
    const customers = await this.customerModel.find({ status: AccountStatus.ACTIVE }).select('companyName').lean().exec();

    const rows = await Promise.all(
      customers.map(async (customer) => {
        const base = { ...entityFilter, customerId: customer._id };
        const periodFilter = withCreatedAtRange(base, range.from, range.to);

        const [total, open, resolved, slaBreaches, response, resolution, reopened, escalations] = await Promise.all([
          this.ticketModel.countDocuments(periodFilter),
          this.ticketModel.countDocuments({ ...base, status: { $in: OPEN_STATUSES } }),
          this.ticketModel.countDocuments(withResolvedAtRange(base, range.from, range.to)),
          this.countCustomerSlaBreaches(customer._id, entityFilter, range),
          this.avgFirstResponseForCustomer(customer._id, entityFilter, range),
          this.avgResolutionForCustomer(customer._id, entityFilter, range),
          this.countReopenedForCustomer(customer._id, entityFilter, range),
          this.ticketModel.countDocuments({ ...periodFilter, tags: 'escalated' }),
        ]);

        const health = this.customerHealth(slaBreaches, total, open);

        return {
          customerId: String(customer._id),
          name: customer.companyName,
          total,
          open,
          resolved,
          slaBreaches,
          avgFirstResponseMinutes: response.avg,
          avgFirstResponseFormatted: formatDurationMinutes(response.avg),
          avgResolutionMinutes: resolution.avg,
          avgResolutionFormatted: formatDurationMinutes(resolution.avg),
          reopened,
          escalations,
          health,
        };
      }),
    );

    return {
      customers: rows.filter((r) => r.total > 0).sort((a, b) => b.total - a.total),
      filters: { dateFrom: range.from.toISOString(), dateTo: range.to.toISOString() },
    };
  }

  async getProjectAnalytics(query: ReportsQueryDto) {
    const entityFilter = buildEntityFilter(query);
    const range = this.resolveRange(query);
    const projects = await this.projectModel.find().select('name customerId').populate('customerId', 'companyName').lean().exec();

    const rows = await Promise.all(
      projects.map(async (project) => {
        const base = { ...entityFilter, projectId: project._id };
        const periodFilter = withCreatedAtRange(base, range.from, range.to);
        const customer = project.customerId as { companyName?: string } | Types.ObjectId | null;

        const [total, open, resolved, slaData, response, resolution, reopened] = await Promise.all([
          this.ticketModel.countDocuments(periodFilter),
          this.ticketModel.countDocuments({ ...base, status: { $in: OPEN_STATUSES } }),
          this.ticketModel.countDocuments(withResolvedAtRange(base, range.from, range.to)),
          this.computeProjectSlaCompliance(project._id, entityFilter, range),
          this.avgFirstResponseForProject(project._id, entityFilter, range),
          this.avgResolutionForProject(project._id, entityFilter, range),
          this.countReopenedForProject(project._id, entityFilter, range),
        ]);

        return {
          projectId: String(project._id),
          name: project.name,
          customerId: customer && typeof customer === 'object' && '_id' in customer ? String((customer as { _id: Types.ObjectId })._id) : String(project.customerId),
          customerName: customer && typeof customer === 'object' && 'companyName' in customer ? (customer as { companyName: string }).companyName : '—',
          total,
          open,
          resolved,
          slaPercent: slaData.complianceRate,
          avgResponseMinutes: response.avg,
          avgResponseFormatted: formatDurationMinutes(response.avg),
          avgResolutionMinutes: resolution.avg,
          avgResolutionFormatted: formatDurationMinutes(resolution.avg),
          reopened,
        };
      }),
    );

    return {
      projects: rows.filter((r) => r.total > 0).sort((a, b) => b.total - a.total),
      filters: { dateFrom: range.from.toISOString(), dateTo: range.to.toISOString() },
    };
  }

  async getCategoryAndPriority(query: ReportsQueryDto) {
    const entityFilter = buildEntityFilter(query);
    const range = this.resolveRange(query);
    const periodFilter = withCreatedAtRange(entityFilter, range.from, range.to);

    const categories = await this.categoryModel.find().select('name').lean().exec();
    const categoryRows = await Promise.all(
      categories.map(async (cat) => {
        const base = { ...entityFilter, categoryId: cat._id };
        const [volume, open, resolved, slaData, response, resolution, reopened] = await Promise.all([
          this.ticketModel.countDocuments({ ...periodFilter, categoryId: cat._id }),
          this.ticketModel.countDocuments({ ...base, status: { $in: OPEN_STATUSES } }),
          this.ticketModel.countDocuments(withResolvedAtRange(base, range.from, range.to)),
          this.computeCategorySlaCompliance(cat._id, entityFilter, range),
          this.avgFirstResponseForCategory(cat._id, entityFilter, range),
          this.avgResolutionForCategory(cat._id, entityFilter, range),
          this.countReopenedForCategory(cat._id, entityFilter, range),
        ]);
        return {
          categoryId: String(cat._id),
          name: cat.name,
          volume,
          open,
          resolved,
          slaPercent: slaData.complianceRate,
          avgResponseMinutes: response.avg,
          avgResponseFormatted: formatDurationMinutes(response.avg),
          avgResolutionMinutes: resolution.avg,
          avgResolutionFormatted: formatDurationMinutes(resolution.avg),
          reopened,
        };
      }),
    );

    const priorityValues = [Priority.P1, Priority.P2, Priority.P3, Priority.P4];
    const priorityRows = await Promise.all(
      priorityValues.map(async (priority) => {
        const base = { ...entityFilter, priority };
        const [volume, open, resolved, breaches, resolution] = await Promise.all([
          this.ticketModel.countDocuments({ ...periodFilter, priority }),
          this.ticketModel.countDocuments({ ...base, status: { $in: OPEN_STATUSES } }),
          this.ticketModel.countDocuments(withResolvedAtRange(base, range.from, range.to)),
          this.countPrioritySlaBreaches(priority, entityFilter, range),
          this.avgResolutionForPriority(priority, entityFilter, range),
        ]);
        return {
          priority,
          label: priorityLabel(priority),
          volume,
          open,
          resolved,
          slaBreaches: breaches,
          avgResolutionMinutes: resolution.avg,
          avgResolutionFormatted: formatDurationMinutes(resolution.avg),
        };
      }),
    );

    return {
      categories: categoryRows.filter((r) => r.volume > 0).sort((a, b) => b.volume - a.volume),
      priorities: priorityRows.filter((r) => r.volume > 0),
      filters: { dateFrom: range.from.toISOString(), dateTo: range.to.toISOString() },
    };
  }

  async getReopenedReport(query: ReportsQueryDto) {
    const entityFilter = buildEntityFilter(query);
    const range = this.resolveRange(query);
    const periodFilter = withCreatedAtRange(entityFilter, range.from, range.to);

    const totalReopened = await this.countReopenedInRange(entityFilter, range.from, range.to);
    const totalCreated = await this.ticketModel.countDocuments(periodFilter);
    const reopenRate = totalCreated > 0 ? Math.round((totalReopened / totalCreated) * 1000) / 10 : 0;

    const activities = await this.activityModel
      .find({
        action: TicketActivityAction.REOPENED,
        createdAt: { $gte: range.from, $lte: range.to },
      })
      .select('ticketId createdAt')
      .lean()
      .exec();

    const ticketIds = [...new Set(activities.map((a) => a.ticketId))];
    const tickets = await this.ticketModel
      .find({ _id: { $in: ticketIds }, ...entityFilter })
      .populate('assignedTo', 'name firstName lastName')
      .populate('customerId', 'companyName')
      .populate('categoryId', 'name')
      .populate('projectId', 'name')
      .lean()
      .exec();

    const byAgent = await this.reopenBreakdown('assignedTo', entityFilter, range);
    const byCustomer = await this.reopenBreakdown('customerId', entityFilter, range);
    const byCategory = await this.reopenBreakdown('categoryId', entityFilter, range);
    const byPriority = await this.reopenBreakdown('priority', entityFilter, range);
    const byProject = await this.reopenBreakdown('projectId', entityFilter, range);

    return {
      summary: { totalReopened, reopenRate },
      breakdown: { byAgent, byCustomer, byCategory, byPriority, byProject },
      tickets: tickets.map((t) => ({
        ticketId: String(t._id),
        number: t.number,
        subject: t.subject,
        status: t.status,
        priority: t.priority,
        agentName: this.populatedUserName(t.assignedTo),
        customerName: this.populatedCustomerName(t.customerId),
        categoryName: this.populatedCategoryName(t.categoryId),
        projectName: this.populatedProjectName(t.projectId),
        createdAt: (t as TicketLean).createdAt,
      })),
      filters: { dateFrom: range.from.toISOString(), dateTo: range.to.toISOString() },
    };
  }

  async getEscalationsReport(query: ReportsQueryDto) {
    const entityFilter = buildEntityFilter(query);
    const range = this.resolveRange(query);
    const periodFilter = withCreatedAtRange(entityFilter, range.from, range.to);
    const escalatedFilter = { ...periodFilter, tags: 'escalated' };

    const [total, pending, resolved, critical] = await Promise.all([
      this.ticketModel.countDocuments(escalatedFilter),
      this.ticketModel.countDocuments({ ...escalatedFilter, status: { $in: OPEN_STATUSES } }),
      this.ticketModel.countDocuments({
        ...escalatedFilter,
        status: { $in: [TicketStatus.RESOLVED, TicketStatus.CLOSED] },
      }),
      this.ticketModel.countDocuments({
        ...escalatedFilter,
        priority: { $in: [Priority.P1, Priority.CRITICAL] },
      }),
    ]);

    const tickets = await this.ticketModel
      .find(escalatedFilter)
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('assignedTo', 'name firstName lastName')
      .populate('customerId', 'companyName')
      .populate('categoryId', 'name')
      .populate('projectId', 'name')
      .lean()
      .exec();

    const byAgent = await this.escalationBreakdown('assignedTo', entityFilter, range);
    const byCategory = await this.escalationBreakdown('categoryId', entityFilter, range);
    const byCustomer = await this.escalationBreakdown('customerId', entityFilter, range);
    const byPriority = await this.escalationBreakdown('priority', entityFilter, range);
    const byProject = await this.escalationBreakdown('projectId', entityFilter, range);

    return {
      summary: { total, pending, resolved, critical },
      breakdown: { byAgent, byCategory, byCustomer, byPriority, byProject },
      tickets: tickets.map((t) => ({
        ticketId: String(t._id),
        number: t.number,
        subject: t.subject,
        status: t.status,
        priority: t.priority,
        agentName: this.populatedUserName(t.assignedTo),
        customerName: this.populatedCustomerName(t.customerId),
        categoryName: this.populatedCategoryName(t.categoryId),
        projectName: this.populatedProjectName(t.projectId),
        createdAt: (t as TicketLean).createdAt,
      })),
      filters: { dateFrom: range.from.toISOString(), dateTo: range.to.toISOString() },
    };
  }

  async exportReport(query: ReportsExportQueryDto): Promise<string> {
    const section = query.section ?? ReportExportSection.OVERVIEW;
    const lines: string[] = [];

    switch (section) {
      case ReportExportSection.OVERVIEW:
        const overview = await this.getOverview(query);
        lines.push('Metric,Value,Trend');
        for (const [key, metric] of Object.entries(overview.kpis)) {
          const m = metric as KpiMetric;
          lines.push(`${key},${m.value},${m.trend ?? ''}`);
        }
        break;
      case ReportExportSection.AGENTS:
        const agents = await this.getAgentPerformance(query);
        lines.push('Agent,Assigned,Open,In Progress,Resolved,Closed,SLA %,Avg First Response,Avg Resolution,Reopened,Escalations,Workload');
        for (const row of agents.agents) {
          lines.push(
            [
              `"${row.name}"`,
              row.assigned,
              row.open,
              row.inProgress,
              row.resolved,
              row.closed,
              row.slaPercent,
              row.avgFirstResponseFormatted ?? '',
              row.avgResolutionFormatted ?? '',
              row.reopened,
              row.escalations,
              row.workload,
            ].join(','),
          );
        }
        break;
      case ReportExportSection.CUSTOMERS:
        const customers = await this.getCustomerAnalytics(query);
        lines.push('Customer,Total,Open,Resolved,SLA Breaches,Avg First Response,Avg Resolution,Reopened,Escalations,Health');
        for (const row of customers.customers) {
          lines.push(
            [
              `"${row.name}"`,
              row.total,
              row.open,
              row.resolved,
              row.slaBreaches,
              row.avgFirstResponseFormatted ?? '',
              row.avgResolutionFormatted ?? '',
              row.reopened,
              row.escalations,
              row.health ?? '',
            ].join(','),
          );
        }
        break;
      default:
        throw new BadRequestException(`Export not supported for section: ${section}`);
    }

    return lines.join('\n');
  }

  private resolveRange(query: ReportsQueryDto): DateRange {
    const range = resolveDateRange(query.dateFrom, query.dateTo);
    if (Number.isNaN(range.from.getTime()) || Number.isNaN(range.to.getTime())) {
      throw new BadRequestException('Invalid date range');
    }
    if (range.from > range.to) {
      throw new BadRequestException('dateFrom must be on or before dateTo');
    }
    return range;
  }

  private kpi(value: number, trend?: number | null, formatted?: string | null): KpiMetric {
    return {
      value,
      trend: trend ?? null,
      formatted: formatted ?? undefined,
    };
  }

  private workloadLevel(openCount: number): 'Healthy' | 'Busy' | 'Overloaded' {
    if (openCount <= WORKLOAD_HEALTHY_MAX) return 'Healthy';
    if (openCount <= WORKLOAD_BUSY_MAX) return 'Busy';
    return 'Overloaded';
  }

  private customerHealth(breaches: number, total: number, open: number): string | null {
    if (total < 3) return null;
    const breachRate = breaches / total;
    if (breachRate > 0.2 || open > 10) return 'At Risk';
    if (breachRate > 0.1) return 'Watch';
    return 'Healthy';
  }

  private userDisplayName(user: { name?: string; firstName?: string; lastName?: string }) {
    if (user.name) return user.name;
    return [user.firstName, user.lastName].filter(Boolean).join(' ') || 'Unknown';
  }

  private populatedUserName(ref: unknown): string {
    if (!ref || typeof ref !== 'object') return '—';
    return this.userDisplayName(ref as { name?: string; firstName?: string; lastName?: string });
  }

  private populatedCustomerName(ref: unknown): string {
    if (!ref || typeof ref !== 'object') return '—';
    return (ref as { companyName?: string }).companyName ?? '—';
  }

  private populatedCategoryName(ref: unknown): string {
    if (!ref || typeof ref !== 'object') return '—';
    return (ref as { name?: string }).name ?? '—';
  }

  private populatedProjectName(ref: unknown): string {
    if (!ref || typeof ref !== 'object') return '—';
    return (ref as { name?: string }).name ?? '—';
  }

  private buildAgingBuckets(tickets: { createdAt?: Date }[]) {
    const now = Date.now();
    return AGING_BUCKETS.map((bucket) => {
      const count = tickets.filter((t) => {
        const age = now - new Date(t.createdAt ?? 0).getTime();
        if (bucket.maxMs == null) return age >= bucket.minMs;
        return age >= bucket.minMs && age < bucket.maxMs;
      }).length;
      return {
        key: bucket.key,
        label: bucket.label,
        minHours: bucket.minMs / 3600000,
        maxHours: bucket.maxMs ? bucket.maxMs / 3600000 : null,
        count,
      };
    });
  }

  private buildStatusFunnel(statusCounts: { name: string; value: number }[]) {
    const order = ['New', 'Assigned', 'In Progress', 'Resolved', 'Closed', 'Reopened'];
    const map = new Map(statusCounts.map((s) => [s.name, s.value]));
    return order.map((status) => ({ status, count: map.get(status) ?? 0 }));
  }

  private async aggregateStatusCounts(entityFilter: Record<string, unknown>) {
    const rows = await this.ticketModel.aggregate<{ _id: string; value: number }>([
      { $match: entityFilter },
      { $group: { _id: '$status', value: { $sum: 1 } } },
    ]);
    return rows.filter((r) => r._id).map((r) => ({ name: r._id, value: r.value }));
  }

  private async aggregatePeakHours(filter: Record<string, unknown>) {
    const rows = await this.ticketModel.aggregate<{ _id: number; value: number }>([
      { $match: filter },
      { $group: { _id: { $hour: '$createdAt' }, value: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
    return rows.map((r) => ({ hour: r._id, count: r.value }));
  }

  private async aggregatePeakDays(filter: Record<string, unknown>) {
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const rows = await this.ticketModel.aggregate<{ _id: number; value: number }>([
      { $match: filter },
      { $group: { _id: { $dayOfWeek: '$createdAt' }, value: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
    return rows.map((r) => ({ day: dayNames[r._id - 1] ?? String(r._id), count: r.value }));
  }

  private async buildVolumeTrend(
    range: DateRange,
    entityFilter: Record<string, unknown>,
    granularity: ReportGranularity,
    includeAllSeries = false,
  ) {
    if (granularity === ReportGranularity.DAILY) {
      const days: { label: string; created: number; resolved: number; closed: number; reopened: number }[] = [];
      const cursor = startOfDay(range.from);
      const end = startOfDay(range.to);

      while (cursor <= end) {
        const from = startOfDay(cursor);
        const to = endOfDay(cursor);
        const [created, resolved, closed, reopened] = await Promise.all([
          this.ticketModel.countDocuments(withCreatedAtRange(entityFilter, from, to)),
          this.ticketModel.countDocuments(withResolvedAtRange(entityFilter, from, to)),
          this.ticketModel.countDocuments(withClosedAtRange(entityFilter, from, to)),
          this.countReopenedInRange(entityFilter, from, to),
        ]);
        days.push({
          label: cursor.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }),
          created,
          resolved,
          closed: includeAllSeries ? closed : closed,
          reopened: includeAllSeries ? reopened : reopened,
        });
        cursor.setDate(cursor.getDate() + 1);
      }
      return days;
    }

    // Weekly or monthly buckets
    const bucketMs =
      granularity === ReportGranularity.WEEKLY ? 7 * 86400000 : 30 * 86400000;
    const buckets: { label: string; created: number; resolved: number; closed: number; reopened: number }[] = [];
    let cursor = startOfDay(range.from);
    const end = range.to;

    while (cursor <= end) {
      const from = cursor;
      const to = endOfDay(new Date(Math.min(cursor.getTime() + bucketMs - 1, end.getTime())));
      const [created, resolved, closed, reopened] = await Promise.all([
        this.ticketModel.countDocuments(withCreatedAtRange(entityFilter, from, to)),
        this.ticketModel.countDocuments(withResolvedAtRange(entityFilter, from, to)),
        this.ticketModel.countDocuments(withClosedAtRange(entityFilter, from, to)),
        this.countReopenedInRange(entityFilter, from, to),
      ]);
      buckets.push({
        label: from.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
        created,
        resolved,
        closed,
        reopened,
      });
      cursor = startOfDay(new Date(cursor.getTime() + bucketMs));
    }
    return buckets;
  }

  private async buildSlaTrend(range: DateRange, entityFilter: Record<string, unknown>) {
    const cursor = startOfDay(range.from);
    const end = startOfDay(range.to);
    const points: { label: string; compliance: number; breaches: number }[] = [];

    while (cursor <= end) {
      const from = startOfDay(cursor);
      const to = endOfDay(cursor);
      const metrics = await this.computeSlaMetrics(entityFilter, {
        from,
        to,
        previousFrom: from,
        previousTo: to,
      });
      points.push({
        label: cursor.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
        compliance: metrics.complianceRate,
        breaches: metrics.breaches,
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    return points;
  }

  private async countReopenedInRange(
    entityFilter: Record<string, unknown>,
    from: Date,
    to: Date,
  ) {
    const activities = await this.activityModel
      .find({ action: TicketActivityAction.REOPENED, createdAt: { $gte: from, $lte: to } })
      .select('ticketId')
      .lean()
      .exec();
    const ticketIds = activities.map((a) => a.ticketId);
    if (ticketIds.length === 0) return 0;
    return this.ticketModel.countDocuments({ _id: { $in: ticketIds }, ...entityFilter });
  }

  private cycleIsBreached(cycle: TicketSlaCycleDocument | Record<string, unknown>, now = new Date()) {
    const c = cycle as TicketSlaCycle;
    if (c.assignmentSlaBreached || c.resolutionSlaBreached) return true;
    if (c.assignmentSlaStatus === SlaCycleStatus.BREACHED || c.resolutionSlaStatus === SlaCycleStatus.BREACHED) {
      return true;
    }
    if (!c.assignmentSlaMetAt && c.assignmentSlaDueAt && c.assignmentSlaDueAt < now) return true;
    if (!c.resolutionSlaMetAt && c.resolutionSlaDueAt && c.resolutionSlaDueAt < now) return true;
    return false;
  }

  private async getTicketIdsForFilter(entityFilter: Record<string, unknown>, range?: DateRange) {
    const filter = range
      ? withCreatedAtRange(entityFilter, range.from, range.to)
      : entityFilter;
    const tickets = await this.ticketModel.find(filter).select('_id').lean().exec();
    return tickets.map((t) => t._id);
  }

  private async computeSlaMetrics(
    entityFilter: Record<string, unknown>,
    range: DateRange,
    extended = false,
  ) {
    const ticketIds = await this.getTicketIdsForFilter(entityFilter, range);
    if (ticketIds.length === 0) {
      return {
        complianceRate: 0,
        complianceTrend: null,
        breaches: 0,
        breachesTrend: null,
        responseComplianceRate: 0,
        resolutionComplianceRate: 0,
        avgFirstResponseMinutes: null,
        avgFirstResponseTrend: null,
        avgResolutionMinutes: null,
        avgResolutionTrend: null,
        medianFirstResponseMinutes: null,
        medianResolutionMinutes: null,
        p90ResponseMinutes: null,
        p95ResponseMinutes: null,
        p90ResolutionMinutes: null,
        p95ResolutionMinutes: null,
      };
    }

    const previousTicketIds = await this.getTicketIdsForFilter(entityFilter, {
      from: range.previousFrom,
      to: range.previousTo,
      previousFrom: range.previousFrom,
      previousTo: range.previousTo,
    });

    const [cycles, previousCycles] = await Promise.all([
      this.slaCycleModel.find({ ticketId: { $in: ticketIds } }).lean().exec(),
      this.slaCycleModel.find({ ticketId: { $in: previousTicketIds } }).lean().exec(),
    ]);

    const now = new Date();
    const breaches = cycles.filter((c) => this.cycleIsBreached(c, now)).length;
    const previousBreaches = previousCycles.filter((c) => this.cycleIsBreached(c, now)).length;
    const complianceRate =
      cycles.length > 0 ? Math.round(((cycles.length - breaches) / cycles.length) * 1000) / 10 : 0;
    const previousCompliance =
      previousCycles.length > 0
        ? Math.round(((previousCycles.length - previousBreaches) / previousCycles.length) * 1000) / 10
        : 0;

    const responseTimes: number[] = [];
    const resolutionTimes: number[] = [];
    let responseMet = 0;
    let resolutionMet = 0;

    for (const cycle of cycles) {
      if (cycle.assignmentSlaMetAt && cycle.startedAt) {
        const mins = (new Date(cycle.assignmentSlaMetAt).getTime() - new Date(cycle.startedAt).getTime()) / 60000;
        if (mins >= 0) responseTimes.push(mins);
      }
      if (!this.cycleIsBreached(cycle, now) || cycle.assignmentSlaMetAt) {
        if (cycle.assignmentSlaMetAt && cycle.assignmentSlaDueAt && cycle.assignmentSlaMetAt <= cycle.assignmentSlaDueAt) {
          responseMet++;
        } else if (cycle.assignmentSlaMetAt) {
          responseMet++;
        }
      }
      if (cycle.resolutionSlaMetAt && cycle.startedAt) {
        const mins = (new Date(cycle.resolutionSlaMetAt).getTime() - new Date(cycle.startedAt).getTime()) / 60000;
        if (mins >= 0) resolutionTimes.push(mins);
      }
      if (cycle.resolutionSlaMetAt) {
        if (!cycle.resolutionSlaDueAt || cycle.resolutionSlaMetAt <= cycle.resolutionSlaDueAt) {
          resolutionMet++;
        }
      }
    }

    responseTimes.sort((a, b) => a - b);
    resolutionTimes.sort((a, b) => a - b);

    const avgResponse = responseTimes.length
      ? responseTimes.reduce((s, v) => s + v, 0) / responseTimes.length
      : null;
    const avgResolution = resolutionTimes.length
      ? resolutionTimes.reduce((s, v) => s + v, 0) / resolutionTimes.length
      : null;

    const responseComplianceRate =
      cycles.length > 0 ? Math.round((responseMet / cycles.length) * 1000) / 10 : 0;
    const resolutionComplianceRate =
      cycles.length > 0 ? Math.round((resolutionMet / cycles.length) * 1000) / 10 : 0;

    const result = {
      complianceRate,
      complianceTrend: percentChange(complianceRate, previousCompliance),
      breaches,
      breachesTrend: percentChange(breaches, previousBreaches),
      responseComplianceRate,
      resolutionComplianceRate,
      avgFirstResponseMinutes: avgResponse,
      avgFirstResponseTrend: null,
      avgResolutionMinutes: avgResolution,
      avgResolutionTrend: null,
      medianFirstResponseMinutes: responseTimes.length ? percentile(responseTimes, 50) : null,
      medianResolutionMinutes: resolutionTimes.length ? percentile(resolutionTimes, 50) : null,
      p90ResponseMinutes: null as number | null,
      p95ResponseMinutes: null as number | null,
      p90ResolutionMinutes: null as number | null,
      p95ResolutionMinutes: null as number | null,
    };

    if (extended && responseTimes.length >= 10) {
      result.p90ResponseMinutes = percentile(responseTimes, 90);
      if (responseTimes.length >= 20) result.p95ResponseMinutes = percentile(responseTimes, 95);
    }
    if (extended && resolutionTimes.length >= 10) {
      result.p90ResolutionMinutes = percentile(resolutionTimes, 90);
      if (resolutionTimes.length >= 20) result.p95ResolutionMinutes = percentile(resolutionTimes, 95);
    }

    return result;
  }

  private async getSlaBreachTable(
    entityFilter: Record<string, unknown>,
    range: DateRange,
    limit: number,
  ) {
    const ticketIds = await this.getTicketIdsForFilter(entityFilter, range);
    if (ticketIds.length === 0) return [];

    const cycles = await this.slaCycleModel
      .find({ ticketId: { $in: ticketIds } })
      .sort({ startedAt: -1 })
      .lean()
      .exec();

    const now = new Date();
    const breachedTicketIds = new Set<string>();
    const cycleByTicket = new Map<string, TicketSlaCycle>();

    for (const cycle of cycles) {
      const id = String(cycle.ticketId);
      if (!cycleByTicket.has(id) && this.cycleIsBreached(cycle, now)) {
        cycleByTicket.set(id, cycle);
        breachedTicketIds.add(id);
      }
    }

    if (breachedTicketIds.size === 0) return [];

    const tickets = await this.ticketModel
      .find({ _id: { $in: [...breachedTicketIds].map((id) => new Types.ObjectId(id)) } })
      .populate('assignedTo', 'name firstName lastName')
      .populate('customerId', 'companyName')
      .populate('projectId', 'name')
      .populate('categoryId', 'name')
      .lean()
      .exec();

    return tickets.slice(0, limit).map((t) => {
      const cycle = cycleByTicket.get(String(t._id));
      const ageMs = now.getTime() - new Date((t as TicketLean).createdAt ?? now).getTime();
      const slaDue = cycle?.resolutionSlaDueAt ?? cycle?.assignmentSlaDueAt;
      return {
        ticketId: String(t._id),
        number: t.number,
        subject: t.subject,
        customerName: this.populatedCustomerName(t.customerId),
        projectName: this.populatedProjectName(t.projectId),
        agentName: this.populatedUserName(t.assignedTo),
        priority: t.priority,
        categoryName: this.populatedCategoryName(t.categoryId),
        slaDue: slaDue ?? null,
        status: t.status,
        ageHours: Math.round(ageMs / 3600000),
      };
    });
  }

  private async breachBreakdown(
    entityFilter: Record<string, unknown>,
    range: DateRange,
    dimension: 'priority' | 'category' | 'agent' | 'customer' | 'project',
  ) {
    const ticketIds = await this.getTicketIdsForFilter(entityFilter, range);
    if (ticketIds.length === 0) return [];

    const tickets = await this.ticketModel
      .find({ _id: { $in: ticketIds } })
      .select('priority categoryId assignedTo customerId projectId')
      .lean()
      .exec();

    const cycles = await this.slaCycleModel.find({ ticketId: { $in: ticketIds } }).lean().exec();
    const now = new Date();
    const breachedIds = new Set<string>();

    for (const cycle of cycles) {
      if (this.cycleIsBreached(cycle, now)) {
        breachedIds.add(String(cycle.ticketId));
      }
    }

    const fieldMap = {
      priority: 'priority',
      category: 'categoryId',
      agent: 'assignedTo',
      customer: 'customerId',
      project: 'projectId',
    } as const;

    const field = fieldMap[dimension];
    const counts = new Map<string, number>();

    for (const ticket of tickets) {
      if (!breachedIds.has(String(ticket._id))) continue;
      const key = String(ticketFieldValue(ticket as TicketLean, field) ?? 'Unknown');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    const rows = [...counts.entries()].map(([id, count]) => ({ id, count }));

    // Resolve names
    if (dimension === 'category') {
      const cats = await this.categoryModel.find({ _id: { $in: rows.map((r) => r.id) } }).lean();
      const nameMap = new Map(cats.map((c) => [String(c._id), c.name]));
      return rows.map((r) => ({ id: r.id, name: nameMap.get(r.id) ?? r.id, count: r.count }));
    }
    if (dimension === 'agent') {
      const users = await this.userModel.find({ _id: { $in: rows.map((r) => r.id) } }).lean();
      const nameMap = new Map(users.map((u) => [String(u._id), this.userDisplayName(u)]));
      return rows.map((r) => ({ id: r.id, name: nameMap.get(r.id) ?? 'Unassigned', count: r.count }));
    }
    if (dimension === 'customer') {
      const customers = await this.customerModel.find({ _id: { $in: rows.map((r) => r.id) } }).lean();
      const nameMap = new Map(customers.map((c) => [String(c._id), c.companyName]));
      return rows.map((r) => ({ id: r.id, name: nameMap.get(r.id) ?? r.id, count: r.count }));
    }
    if (dimension === 'project') {
      const projects = await this.projectModel.find({ _id: { $in: rows.map((r) => r.id) } }).lean();
      const nameMap = new Map(projects.map((p) => [String(p._id), p.name]));
      return rows.map((r) => ({ id: r.id, name: nameMap.get(r.id) ?? r.id, count: r.count }));
    }

    return rows.map((r) => ({ id: r.id, name: priorityLabel(r.id), count: r.count }));
  }

  private async computeAgentSlaCompliance(agentId: Types.ObjectId, entityFilter: Record<string, unknown>, range: DateRange) {
    const ticketIds = await this.getTicketIdsForFilter({ ...entityFilter, assignedTo: agentId }, range);
    if (ticketIds.length === 0) return { complianceRate: 0 };
    const cycles = await this.slaCycleModel.find({ ticketId: { $in: ticketIds } }).lean().exec();
    const now = new Date();
    const breaches = cycles.filter((c) => this.cycleIsBreached(c, now)).length;
    return { complianceRate: cycles.length > 0 ? Math.round(((cycles.length - breaches) / cycles.length) * 1000) / 10 : 0 };
  }

  private async countAgentSlaBreaches(agentId: Types.ObjectId, entityFilter: Record<string, unknown>) {
    const ticketIds = await this.ticketModel.find({ ...entityFilter, assignedTo: agentId }).select('_id').lean().exec();
    if (ticketIds.length === 0) return 0;
    const cycles = await this.slaCycleModel.find({ ticketId: { $in: ticketIds.map((t) => t._id) } }).lean().exec();
    const now = new Date();
    return cycles.filter((c) => this.cycleIsBreached(c, now)).length;
  }

  private async avgFirstResponseForAgent(agentId: Types.ObjectId, entityFilter: Record<string, unknown>, range: DateRange) {
    return this.avgResponseTime({ ...entityFilter, assignedTo: agentId }, range);
  }

  private async avgResolutionForAgent(agentId: Types.ObjectId, entityFilter: Record<string, unknown>, range: DateRange) {
    return this.avgResolutionTime({ ...entityFilter, assignedTo: agentId }, range);
  }

  private async avgFirstResponseForCustomer(customerId: Types.ObjectId, entityFilter: Record<string, unknown>, range: DateRange) {
    return this.avgResponseTime({ ...entityFilter, customerId }, range);
  }

  private async avgResolutionForCustomer(customerId: Types.ObjectId, entityFilter: Record<string, unknown>, range: DateRange) {
    return this.avgResolutionTime({ ...entityFilter, customerId }, range);
  }

  private async avgFirstResponseForProject(projectId: Types.ObjectId, entityFilter: Record<string, unknown>, range: DateRange) {
    return this.avgResponseTime({ ...entityFilter, projectId }, range);
  }

  private async avgResolutionForProject(projectId: Types.ObjectId, entityFilter: Record<string, unknown>, range: DateRange) {
    return this.avgResolutionTime({ ...entityFilter, projectId }, range);
  }

  private async avgFirstResponseForCategory(categoryId: Types.ObjectId, entityFilter: Record<string, unknown>, range: DateRange) {
    return this.avgResponseTime({ ...entityFilter, categoryId }, range);
  }

  private async avgResolutionForCategory(categoryId: Types.ObjectId, entityFilter: Record<string, unknown>, range: DateRange) {
    return this.avgResolutionTime({ ...entityFilter, categoryId }, range);
  }

  private async avgResolutionForPriority(priority: Priority, entityFilter: Record<string, unknown>, range: DateRange) {
    return this.avgResolutionTime({ ...entityFilter, priority }, range);
  }

  private async avgResponseTime(filter: Record<string, unknown>, range: DateRange) {
    const ticketIds = await this.getTicketIdsForFilter(filter, range);
    if (ticketIds.length === 0) return { avg: null };
    const cycles = await this.slaCycleModel.find({ ticketId: { $in: ticketIds } }).lean().exec();
    const times: number[] = [];
    for (const cycle of cycles) {
      if (cycle.assignmentSlaMetAt && cycle.startedAt) {
        const mins = (new Date(cycle.assignmentSlaMetAt).getTime() - new Date(cycle.startedAt).getTime()) / 60000;
        if (mins >= 0) times.push(mins);
      }
    }
    return { avg: times.length ? times.reduce((s, v) => s + v, 0) / times.length : null };
  }

  private async avgResolutionTime(filter: Record<string, unknown>, range: DateRange) {
    const ticketIds = await this.getTicketIdsForFilter(filter, range);
    if (ticketIds.length === 0) return { avg: null };
    const cycles = await this.slaCycleModel.find({ ticketId: { $in: ticketIds } }).lean().exec();
    const times: number[] = [];
    for (const cycle of cycles) {
      if (cycle.resolutionSlaMetAt && cycle.startedAt) {
        const mins = (new Date(cycle.resolutionSlaMetAt).getTime() - new Date(cycle.startedAt).getTime()) / 60000;
        if (mins >= 0) times.push(mins);
      }
    }
    if (times.length === 0) {
      const tickets = await this.ticketModel
        .find({ _id: { $in: ticketIds }, resolvedAt: { $ne: null } })
        .select('createdAt resolvedAt')
        .lean()
        .exec();
      for (const t of tickets) {
        const createdAt = (t as TicketLean).createdAt;
        if (t.resolvedAt && createdAt) {
          const mins = (new Date(t.resolvedAt).getTime() - new Date(createdAt).getTime()) / 60000;
          if (mins >= 0) times.push(mins);
        }
      }
    }
    return { avg: times.length ? times.reduce((s, v) => s + v, 0) / times.length : null };
  }

  private async computeProjectSlaCompliance(projectId: Types.ObjectId, entityFilter: Record<string, unknown>, range: DateRange) {
    const ticketIds = await this.getTicketIdsForFilter({ ...entityFilter, projectId }, range);
    if (ticketIds.length === 0) return { complianceRate: 0 };
    const cycles = await this.slaCycleModel.find({ ticketId: { $in: ticketIds } }).lean().exec();
    const now = new Date();
    const breaches = cycles.filter((c) => this.cycleIsBreached(c, now)).length;
    return { complianceRate: cycles.length > 0 ? Math.round(((cycles.length - breaches) / cycles.length) * 1000) / 10 : 0 };
  }

  private async computeCategorySlaCompliance(categoryId: Types.ObjectId, entityFilter: Record<string, unknown>, range: DateRange) {
    const ticketIds = await this.getTicketIdsForFilter({ ...entityFilter, categoryId }, range);
    if (ticketIds.length === 0) return { complianceRate: 0 };
    const cycles = await this.slaCycleModel.find({ ticketId: { $in: ticketIds } }).lean().exec();
    const now = new Date();
    const breaches = cycles.filter((c) => this.cycleIsBreached(c, now)).length;
    return { complianceRate: cycles.length > 0 ? Math.round(((cycles.length - breaches) / cycles.length) * 1000) / 10 : 0 };
  }

  private async countCustomerSlaBreaches(customerId: Types.ObjectId, entityFilter: Record<string, unknown>, range: DateRange) {
    const ticketIds = await this.getTicketIdsForFilter({ ...entityFilter, customerId }, range);
    if (ticketIds.length === 0) return 0;
    const cycles = await this.slaCycleModel.find({ ticketId: { $in: ticketIds } }).lean().exec();
    const now = new Date();
    return cycles.filter((c) => this.cycleIsBreached(c, now)).length;
  }

  private async countPrioritySlaBreaches(priority: Priority, entityFilter: Record<string, unknown>, range: DateRange) {
    const ticketIds = await this.getTicketIdsForFilter({ ...entityFilter, priority }, range);
    if (ticketIds.length === 0) return 0;
    const cycles = await this.slaCycleModel.find({ ticketId: { $in: ticketIds } }).lean().exec();
    const now = new Date();
    return cycles.filter((c) => this.cycleIsBreached(c, now)).length;
  }

  private async countReopenedForAgent(agentId: Types.ObjectId, entityFilter: Record<string, unknown>, range: DateRange) {
    return this.countReopenedInRange({ ...entityFilter, assignedTo: agentId }, range.from, range.to);
  }

  private async countReopenedForCustomer(customerId: Types.ObjectId, entityFilter: Record<string, unknown>, range: DateRange) {
    return this.countReopenedInRange({ ...entityFilter, customerId }, range.from, range.to);
  }

  private async countReopenedForProject(projectId: Types.ObjectId, entityFilter: Record<string, unknown>, range: DateRange) {
    return this.countReopenedInRange({ ...entityFilter, projectId }, range.from, range.to);
  }

  private async countReopenedForCategory(categoryId: Types.ObjectId, entityFilter: Record<string, unknown>, range: DateRange) {
    return this.countReopenedInRange({ ...entityFilter, categoryId }, range.from, range.to);
  }

  private async reopenBreakdown(
    field: 'assignedTo' | 'customerId' | 'categoryId' | 'priority' | 'projectId',
    entityFilter: Record<string, unknown>,
    range: DateRange,
  ) {
    const activities = await this.activityModel
      .find({ action: TicketActivityAction.REOPENED, createdAt: { $gte: range.from, $lte: range.to } })
      .select('ticketId')
      .lean()
      .exec();
    const ticketIds = activities.map((a) => a.ticketId);
    if (ticketIds.length === 0) return [];

    const tickets = await this.ticketModel
      .find({ _id: { $in: ticketIds }, ...entityFilter })
      .select(field)
      .lean()
      .exec();

    const counts = new Map<string, number>();
    for (const t of tickets) {
      const key = String(ticketFieldValue(t as TicketLean, field) ?? 'Unknown');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count);
  }

  private async escalationBreakdown(
    field: 'assignedTo' | 'customerId' | 'categoryId' | 'priority' | 'projectId',
    entityFilter: Record<string, unknown>,
    range: DateRange,
  ) {
    const tickets = await this.ticketModel
      .find(withCreatedAtRange({ ...entityFilter, tags: 'escalated' }, range.from, range.to))
      .select(field)
      .lean()
      .exec();

    const counts = new Map<string, number>();
    for (const t of tickets) {
      const key = String(ticketFieldValue(t as TicketLean, field) ?? 'Unknown');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count);
  }
}
