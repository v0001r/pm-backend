import { SortOrder } from '../../common/interfaces/pagination.interface';
import { AccountStatus, InvitationStatus, Role } from '../../common/enums';

export interface UserQueryOptions {
  page?: number;
  limit?: number;
  search?: string;
  departmentId?: string;
  teamId?: string;
  role?: Role;
  status?: AccountStatus;
  invitationStatus?: InvitationStatus;
  dateOfJoiningFrom?: string;
  dateOfJoiningTo?: string;
  sortBy?: string;
  sortOrder?: SortOrder;
}
