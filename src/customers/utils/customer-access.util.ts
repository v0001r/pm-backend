import { ForbiddenException } from '@nestjs/common';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { Role } from '../../common/enums';

export function assertCustomerAdmin(user: AuthUser) {
  if (user.role !== Role.ADMIN) {
    throw new ForbiddenException('Only administrators can perform this action');
  }
}

export function assertCustomerWriter(user: AuthUser) {
  if (user.role !== Role.ADMIN && user.role !== Role.STAFF) {
    throw new ForbiddenException('You do not have permission to perform this action');
  }
}

export function assertCustomerReader(user: AuthUser) {
  if (user.role !== Role.ADMIN && user.role !== Role.STAFF) {
    throw new ForbiddenException('You do not have permission to view customers');
  }
}
