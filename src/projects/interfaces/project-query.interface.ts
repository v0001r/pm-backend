import { ProjectStatus } from '../../common/enums';
import { SortOrder } from '../../common/interfaces/pagination.interface';

export enum ProjectDeadlineFilter {
  EXPIRED = 'expired',
  TODAY = 'today',
  TOMORROW = 'tomorrow',
  NEXT_7_DAYS = 'next7',
  NEXT_15_DAYS = 'next15',
  CUSTOM = 'custom',
}

export type ProjectSortField = 'name' | 'startDate' | 'endDate' | 'createdAt';

export interface ProjectQueryFilters {
  search?: string;
  label?: string;
  status?: ProjectStatus;
  customerId?: string;
  deadline?: ProjectDeadlineFilter;
  startDateFrom?: Date;
  startDateTo?: Date;
  endDateFrom?: Date;
  endDateTo?: Date;
  projectIds?: string[];
  customerIds?: string[];
  includeDeleted?: boolean;
}

export interface ProjectQueryOptions extends ProjectQueryFilters {
  page?: number;
  limit?: number;
  sortBy?: ProjectSortField;
  sortOrder?: SortOrder;
}

export interface ProjectMemberQueryOptions {
  search?: string;
  page?: number;
  limit?: number;
}

export interface ProjectActivityQueryOptions {
  page?: number;
  limit?: number;
}
