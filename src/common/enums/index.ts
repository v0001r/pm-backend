export enum Role {
  ADMIN = 'Admin',
  STAFF = 'Staff',
  CLIENT = 'Client',
}

export enum AccountStatus {
  ACTIVE = 'Active',
  INACTIVE = 'Inactive',
  SUSPENDED = 'Suspended',
}

export enum TicketStatus {
  NEW = 'New',
  ASSIGNED = 'Assigned',
  IN_PROGRESS = 'In Progress',
  RESOLVED = 'Resolved',
  CLOSED = 'Closed',
  REOPENED = 'Reopened',
  CANCELLED = 'Cancelled',
}

export enum Priority {
  P1 = 'P1',
  P2 = 'P2',
  P3 = 'P3',
  P4 = 'P4',
  LOW = 'Low',
  MEDIUM = 'Medium',
  HIGH = 'High',
  CRITICAL = 'Critical',
}

export enum CommentType {
  PUBLIC = 'Public',
  INTERNAL = 'Internal',
}

export enum TicketActivityAction {
  TICKET_CREATED = 'Ticket Created',
  ASSIGNED = 'Assigned',
  PRIORITY_CHANGED = 'Priority Changed',
  STATUS_CHANGED = 'Status Changed',
  COMMENT_ADDED = 'Comment Added',
  ATTACHMENT_UPLOADED = 'Attachment Uploaded',
  SLA_BREACHED = 'SLA Breached',
  REOPENED = 'Reopened',
  CLOSED = 'Closed',
  APPROVAL_RECEIVED = 'Approval Received',
  AUTO_CLOSED = 'Auto Closed',
}

export enum ClosureType {
  MANUAL = 'Manual',
  AUTO_CLOSED = 'Auto Closed',
  APPROVED = 'Approved',
}

export enum ApprovalStatus {
  NONE = 'None',
  PENDING = 'Pending',
  APPROVED = 'Approved',
  REJECTED = 'Rejected',
}

export enum SlaCycleStatus {
  WITHIN_SLA = 'Within SLA',
  NEAR_BREACH = 'Near Breach',
  BREACHED = 'Breached',
  MET = 'Met',
}

export enum TicketSlaStatus {
  ACTIVE = 'Active',
  RESOLVED_WITHIN_SLA = 'Resolved Within SLA',
  CLOSED_WITHIN_SLA = 'Closed Within SLA',
  BREACHED = 'Breached',
  CLOSED_BY_REQUESTER = 'Closed by Requester',
  RESOLVED_BY_REQUESTER = 'Resolved by Requester',
  CANCELLED = 'Cancelled',
}

export enum SlaBreachType {
  ASSIGNMENT = 'assignment',
  RESOLUTION = 'resolution',
}

export enum TicketRelationType {
  RELATED = 'Related',
  DUPLICATE = 'Duplicate',
  BLOCKS = 'Blocks',
  BLOCKED_BY = 'Blocked By',
}

export enum NotificationType {
  TICKET = 'ticket',
  REPLY = 'reply',
  STATUS = 'status',
  SECURITY = 'security',
  ASSIGNMENT = 'assignment',
  SLA = 'sla',
  APPROVAL = 'approval',
}

export enum ProjectStatus {
  OPEN = 'Open',
  ON_HOLD = 'On Hold',
  COMPLETED = 'Completed',
  CANCELLED = 'Cancelled',
}

export enum ProjectMemberStatus {
  ACTIVE = 'Active',
  INACTIVE = 'Inactive',
  REMOVED = 'Removed',
}

export enum ProjectActivityAction {
  PROJECT_CREATED = 'Project Created',
  PROJECT_UPDATED = 'Project Updated',
  STATUS_CHANGED = 'Project Status Changed',
  MEMBER_ADDED = 'Member Added',
  MEMBER_REMOVED = 'Member Removed',
  HOURS_UPDATED = 'Hours Updated',
}

export enum TimesheetStatus {
  DRAFT = 'Draft',
  SUBMITTED = 'Submitted',
  APPROVED = 'Approved',
}

export const PROJECT_ID_PREFIX = 'PRJ';
export const PROJECT_ID_SEQUENCE_KEY = 'project';

export const CUSTOMER_ID_PREFIX = 'CUS';
export const CUSTOMER_ID_SEQUENCE_KEY = 'customer';

export const CONTACT_ID_PREFIX = 'CTC';
export const CONTACT_ID_SEQUENCE_KEY = 'contact';

export const EMPLOYEE_ID_PREFIX = 'EMP';
export const EMPLOYEE_ID_SEQUENCE_KEY = 'employee';

export const TICKET_ID_PREFIX = 'TKT';
export const TICKET_ID_SEQUENCE_KEY = 'ticket';

export const SEQUENCE_ID_PAD_LENGTH = 3;

export function formatSequenceId(prefix: string, value: number) {
  return `${prefix}-${String(value).padStart(SEQUENCE_ID_PAD_LENGTH, '0')}`;
}

export enum Gender {
  MALE = 'Male',
  FEMALE = 'Female',
  OTHER = 'Other',
  PREFER_NOT_TO_SAY = 'Prefer not to say',
}

export enum UserActivityAction {
  USER_CREATED = 'User Created',
  USER_UPDATED = 'User Updated',
  ROLE_CHANGED = 'Role Changed',
  DEPARTMENT_CHANGED = 'Department Changed',
  INVITATION_SENT = 'Invitation Sent',
  INVITATION_RESENT = 'Invitation Resent',
  INVITATION_ACCEPTED = 'Invitation Accepted',
  PASSWORD_RESET = 'Password Reset',
  PASSWORD_CHANGED = 'Password Changed',
  ACCOUNT_ACTIVATED = 'Account Activated',
  ACCOUNT_DEACTIVATED = 'Account Deactivated',
  LOGIN_ENABLED = 'Login Enabled',
  LOGIN_DISABLED = 'Login Disabled',
}

export enum InvitationStatus {
  NOT_SENT = 'Not Sent',
  PENDING = 'Pending',
  ACCEPTED = 'Accepted',
  EXPIRED = 'Expired',
  RESENT = 'Resent',
}

export enum CustomerActivityAction {
  CUSTOMER_CREATED = 'Customer Created',
  CUSTOMER_UPDATED = 'Customer Updated',
  CUSTOMER_ACTIVATED = 'Customer Activated',
  CUSTOMER_DEACTIVATED = 'Customer Deactivated',
  CUSTOMER_DELETED = 'Customer Deleted',
  CONTACT_CREATED = 'Contact Created',
  CONTACT_UPDATED = 'Contact Updated',
  CONTACT_ACTIVATED = 'Contact Activated',
  CONTACT_DEACTIVATED = 'Contact Deactivated',
  PRIMARY_CONTACT_CHANGED = 'Primary Contact Changed',
  INVITATION_SENT = 'Invitation Sent',
  INVITATION_RESENT = 'Invitation Resent',
  INVITATION_ACCEPTED = 'Invitation Accepted',
}
