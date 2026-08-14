import { SortOrder } from '../../common/interfaces/pagination.interface';
import { Priority, TicketStatus } from '../../common/enums';

export interface TicketQueryOptions {
  page?: number;
  limit?: number;
  search?: string;
  projectId?: string;
  customerId?: string;
  clientId?: string;
  categoryId?: string;
  priority?: Priority;
  status?: TicketStatus;
  assignmentGroupId?: string;
  assignedTo?: string;
  unassigned?: boolean;
  createdBy?: string;
  createdFrom?: string;
  createdTo?: string;
  lastActivityFrom?: string;
  lastActivityTo?: string;
  tag?: string;
  sortBy?: string;
  sortOrder?: SortOrder;
}
