import { TicketStatus, Role } from '../../common/enums';

const TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  [TicketStatus.NEW]: [TicketStatus.ASSIGNED, TicketStatus.IN_PROGRESS, TicketStatus.CANCELLED],
  [TicketStatus.ASSIGNED]: [TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED, TicketStatus.CANCELLED],
  [TicketStatus.IN_PROGRESS]: [TicketStatus.ASSIGNED, TicketStatus.RESOLVED, TicketStatus.CANCELLED],
  [TicketStatus.RESOLVED]: [TicketStatus.CLOSED, TicketStatus.REOPENED],
  [TicketStatus.CLOSED]: [TicketStatus.REOPENED],
  [TicketStatus.REOPENED]: [TicketStatus.ASSIGNED, TicketStatus.IN_PROGRESS],
  [TicketStatus.CANCELLED]: [],
};

const LEGACY_STATUS_MAP: Record<string, TicketStatus> = {
  Open: TicketStatus.ASSIGNED,
  Pending: TicketStatus.IN_PROGRESS,
  'Pending Client': TicketStatus.IN_PROGRESS,
  'Pending Approval': TicketStatus.RESOLVED,
};

export function normalizeTicketStatus(status: TicketStatus | string): TicketStatus {
  return LEGACY_STATUS_MAP[status] ?? (status as TicketStatus);
}

export function canTransition(from: TicketStatus | string, to: TicketStatus | string): boolean {
  const normalizedFrom = normalizeTicketStatus(from);
  const normalizedTo = normalizeTicketStatus(to);
  const allowed = TRANSITIONS[normalizedFrom] ?? [];
  return allowed.includes(normalizedTo);
}

export function canCloseTicket(role: Role, isRequester: boolean): boolean {
  if (role === Role.ADMIN) return true;
  if (role === Role.CLIENT && isRequester) return true;
  return false;
}

export function canReopenTicket(role: Role, isRequester: boolean): boolean {
  return canCloseTicket(role, isRequester);
}
