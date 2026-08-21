import { ForbiddenException } from '@nestjs/common';
import { Types } from 'mongoose';
import { AccountStatus, Role } from '../common/enums';
import {
  assertUserCanLogin,
  INACTIVE_ACCOUNT_MESSAGE,
  type ContactStatusReader,
  type CustomerStatusReader,
} from './auth-access.validator';

describe('assertUserCanLogin', () => {
  const customerId = new Types.ObjectId();
  const contactId = new Types.ObjectId();

  let customersRepository: jest.Mocked<CustomerStatusReader>;
  let contactsRepository: jest.Mocked<ContactStatusReader>;

  const activeCustomer = {
    status: AccountStatus.ACTIVE,
    portalEnabled: true,
  };

  const activeContact = {
    status: AccountStatus.ACTIVE,
    portalAccess: true,
  };

  const buildClientUser = (overrides: Record<string, unknown> = {}) => ({
    role: Role.CLIENT,
    status: AccountStatus.ACTIVE,
    loginEnabled: true,
    customerId,
    contactId,
    ...overrides,
  });

  beforeEach(() => {
    customersRepository = { findById: jest.fn() };
    contactsRepository = { findById: jest.fn() };
  });

  it('allows an active primary client when customer and contact are active', async () => {
    customersRepository.findById.mockResolvedValue(activeCustomer);
    contactsRepository.findById.mockResolvedValue(activeContact);

    await expect(
      assertUserCanLogin(buildClientUser(), customersRepository, contactsRepository),
    ).resolves.toBeUndefined();
  });

  it('blocks an inactive client user', async () => {
    await expect(
      assertUserCanLogin(
        buildClientUser({ status: AccountStatus.INACTIVE }),
        customersRepository,
        contactsRepository,
      ),
    ).rejects.toThrow(new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE));

    expect(customersRepository.findById).not.toHaveBeenCalled();
  });

  it('blocks a client when the parent customer is inactive even if user status is active', async () => {
    customersRepository.findById.mockResolvedValue({
      status: AccountStatus.INACTIVE,
      portalEnabled: true,
    });

    await expect(
      assertUserCanLogin(buildClientUser(), customersRepository, contactsRepository),
    ).rejects.toThrow(new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE));

    expect(contactsRepository.findById).not.toHaveBeenCalled();
  });

  it('blocks a client when portal access is disabled on the customer', async () => {
    customersRepository.findById.mockResolvedValue({
      status: AccountStatus.ACTIVE,
      portalEnabled: false,
    });

    await expect(
      assertUserCanLogin(buildClientUser(), customersRepository, contactsRepository),
    ).rejects.toThrow(new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE));
  });

  it('blocks an additional contact account when the linked contact is inactive', async () => {
    customersRepository.findById.mockResolvedValue(activeCustomer);
    contactsRepository.findById.mockResolvedValue({
      status: AccountStatus.INACTIVE,
      portalAccess: true,
    });

    await expect(
      assertUserCanLogin(buildClientUser(), customersRepository, contactsRepository),
    ).rejects.toThrow(new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE));
  });

  it('blocks an additional contact account when portal access is disabled on the contact', async () => {
    customersRepository.findById.mockResolvedValue(activeCustomer);
    contactsRepository.findById.mockResolvedValue({
      status: AccountStatus.ACTIVE,
      portalAccess: false,
    });

    await expect(
      assertUserCanLogin(buildClientUser(), customersRepository, contactsRepository),
    ).rejects.toThrow(new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE));
  });

  it('allows a reactivated client after customer and contact are active again', async () => {
    customersRepository.findById.mockResolvedValue(activeCustomer);
    contactsRepository.findById.mockResolvedValue(activeContact);

    await expect(
      assertUserCanLogin(
        buildClientUser({ status: AccountStatus.ACTIVE }),
        customersRepository,
        contactsRepository,
      ),
    ).resolves.toBeUndefined();
  });

  it('does not apply customer portal checks to active internal users', async () => {
    await expect(
      assertUserCanLogin(
        {
          role: Role.ADMIN,
          status: AccountStatus.ACTIVE,
          loginEnabled: true,
        },
        customersRepository,
        contactsRepository,
      ),
    ).resolves.toBeUndefined();

    expect(customersRepository.findById).not.toHaveBeenCalled();
    expect(contactsRepository.findById).not.toHaveBeenCalled();
  });

  it('blocks clients without a linked customer', async () => {
    await expect(
      assertUserCanLogin(
        buildClientUser({ customerId: null }),
        customersRepository,
        contactsRepository,
      ),
    ).rejects.toThrow(new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE));
  });
});
