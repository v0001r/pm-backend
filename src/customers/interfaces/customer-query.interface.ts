import type { SortOrder } from '../../common/interfaces/pagination.interface';
import { AccountStatus, InvitationStatus } from '../../common/enums';

export type CustomerSortField = 'companyName' | 'customerId' | 'createdAt' | 'status';

export interface CustomerQueryOptions {
  page?: number;
  limit?: number;
  search?: string;
  status?: AccountStatus;
  invitationStatus?: InvitationStatus;
  excludeCustomerIds?: string[];
  createdFrom?: string;
  createdTo?: string;
  sortBy?: CustomerSortField;
  sortOrder?: SortOrder;
  includeInactive?: boolean;
}
