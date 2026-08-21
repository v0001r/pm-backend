import { ForbiddenException } from '@nestjs/common';
import { AccountStatus, Role } from '../common/enums';

export const INACTIVE_ACCOUNT_MESSAGE =
  'Your account is inactive. Please contact the administrator.';

export interface LoginEligibleUser {
  role: Role;
  status: AccountStatus;
  loginEnabled?: boolean;
  customerId?: { toString(): string } | null;
  contactId?: { toString(): string } | null;
}

export interface CustomerStatusReader {
  findById(id: string): Promise<{ status: AccountStatus; portalEnabled: boolean } | null>;
}

export interface ContactStatusReader {
  findById(id: string): Promise<{ status: AccountStatus; portalAccess: boolean } | null>;
}

export async function assertUserCanLogin(
  user: LoginEligibleUser,
  customersRepository: CustomerStatusReader,
  contactsRepository: ContactStatusReader,
) {
  if (user.loginEnabled === false) {
    throw new ForbiddenException('Login is disabled for this account. Contact your administrator.');
  }

  if (user.status !== AccountStatus.ACTIVE) {
    throw new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE);
  }

  if (user.role === Role.CLIENT) {
    await assertClientPortalAccess(user, customersRepository, contactsRepository);
  }
}

async function assertClientPortalAccess(
  user: LoginEligibleUser,
  customersRepository: CustomerStatusReader,
  contactsRepository: ContactStatusReader,
) {
  if (!user.customerId) {
    throw new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE);
  }

  const customer = await customersRepository.findById(user.customerId.toString());
  if (!customer || customer.status !== AccountStatus.ACTIVE || !customer.portalEnabled) {
    throw new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE);
  }

  if (!user.contactId) {
    throw new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE);
  }

  const contact = await contactsRepository.findById(user.contactId.toString());
  if (!contact || contact.status !== AccountStatus.ACTIVE || !contact.portalAccess) {
    throw new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE);
  }
}
