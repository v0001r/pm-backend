import { Role } from '../../common/enums';

export interface AuthUser {
  id: string;
  role: Role;
  email?: string;
  name?: string;
  customerId?: string;
  mustChangePassword?: boolean;
}
