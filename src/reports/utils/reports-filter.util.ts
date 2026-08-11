import { Types } from 'mongoose';
import { Priority, TicketStatus } from '../../common/enums';
import type { ReportsQueryDto } from '../dto/reports-query.dto';

export const CLOSED_STATUSES = [TicketStatus.RESOLVED, TicketStatus.CLOSED, TicketStatus.CANCELLED];
export const OPEN_STATUSES = [
  TicketStatus.NEW,
  TicketStatus.ASSIGNED,
  TicketStatus.IN_PROGRESS,
  TicketStatus.REOPENED,
];

export function buildEntityFilter(query: ReportsQueryDto): Record<string, unknown> {
  const filter: Record<string, unknown> = { isDeleted: false };

  if (query.customerId) filter.customerId = new Types.ObjectId(query.customerId);
  if (query.projectId) filter.projectId = new Types.ObjectId(query.projectId);
  if (query.assignedTo) filter.assignedTo = new Types.ObjectId(query.assignedTo);
  if (query.assignmentGroupId) filter.assignmentGroupId = new Types.ObjectId(query.assignmentGroupId);
  if (query.status) filter.status = query.status;
  if (query.priority) filter.priority = query.priority;
  if (query.categoryId) filter.categoryId = new Types.ObjectId(query.categoryId);
  if (query.tag) filter.tags = query.tag;

  return filter;
}

export function withCreatedAtRange(
  filter: Record<string, unknown>,
  from: Date,
  to: Date,
): Record<string, unknown> {
  return { ...filter, createdAt: { $gte: from, $lte: to } };
}

export function withResolvedAtRange(
  filter: Record<string, unknown>,
  from: Date,
  to: Date,
): Record<string, unknown> {
  return { ...filter, resolvedAt: { $gte: from, $lte: to } };
}

export function withClosedAtRange(
  filter: Record<string, unknown>,
  from: Date,
  to: Date,
): Record<string, unknown> {
  return { ...filter, closedAt: { $gte: from, $lte: to } };
}

export function openTicketFilter(entityFilter: Record<string, unknown>) {
  return { ...entityFilter, status: { $in: OPEN_STATUSES } };
}

export function backlogTicketFilter(entityFilter: Record<string, unknown>) {
  return { ...entityFilter, status: { $nin: CLOSED_STATUSES } };
}

export function priorityLabel(priority: string) {
  const map: Record<string, string> = {
    P1: 'Critical',
    P2: 'High',
    P3: 'Medium',
    P4: 'Low',
    Critical: 'Critical',
    High: 'High',
    Medium: 'Medium',
    Low: 'Low',
  };
  return map[priority] ?? priority;
}

export function highPriorities(): Priority[] {
  return [Priority.P1, Priority.P2, Priority.HIGH, Priority.CRITICAL];
}
