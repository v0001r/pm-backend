jest.mock('../customers/services/customer-invitation.service', () => ({
  CustomerInvitationService: class CustomerInvitationService {},
}));

jest.mock('../customers/repositories/invitations.repository', () => ({
  InvitationsRepository: class InvitationsRepository {},
}));

jest.mock('../users/repositories/staff-invitations.repository', () => ({
  StaffInvitationsRepository: class StaffInvitationsRepository {},
}));

jest.mock('../customers/repositories/customers.repository', () => ({
  CustomersRepository: class CustomersRepository {},
}));

jest.mock('../customers/repositories/contacts.repository', () => ({
  ContactsRepository: class ContactsRepository {},
}));

jest.mock('../customers/repositories/customer-activities.repository', () => ({
  CustomerActivitiesRepository: class CustomerActivitiesRepository {},
}));

jest.mock('../mail/mail.service', () => ({
  MailService: class MailService {},
}));

jest.mock('../users/schemas/user.schema', () => ({
  User: class User {},
}));

import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import {
  ACTIVATION_ERROR_CODES,
  ACTIVATION_ERROR_MESSAGES,
} from './activation.constants';
import { AccountActivationService } from './account-activation.service';
import { InvitationStatus, AccountStatus, Role } from '../common/enums';
import { CustomerInvitationService } from '../customers/services/customer-invitation.service';
import { InvitationsRepository } from '../customers/repositories/invitations.repository';
import { StaffInvitationsRepository } from '../users/repositories/staff-invitations.repository';
import { CustomersRepository } from '../customers/repositories/customers.repository';
import { ContactsRepository } from '../customers/repositories/contacts.repository';
import { CustomerActivitiesRepository } from '../customers/repositories/customer-activities.repository';
import { MailService } from '../mail/mail.service';
import { User } from '../users/schemas/user.schema';

describe('AccountActivationService', () => {
  const token = 'a'.repeat(64);
  const password = 'Password@123';
  const userId = new Types.ObjectId();
  const invitationId = new Types.ObjectId();

  let service: AccountActivationService;
  let customerInvitationsRepository: {
    findByToken: jest.Mock;
    markAccepted: jest.Mock;
    markExpired: jest.Mock;
  };
  let staffInvitationsRepository: {
    findByToken: jest.Mock;
    markAccepted: jest.Mock;
    markExpired: jest.Mock;
  };
  let customerInvitationService: { markInvitationExpired: jest.Mock };
  let customersRepository: { findById: jest.Mock; updateById: jest.Mock };
  let contactsRepository: { updateById: jest.Mock };
  let activitiesRepository: { create: jest.Mock };
  let mailService: { sendWelcome: jest.Mock };
  let userModel: { findOne: jest.Mock };

  beforeEach(async () => {
    customerInvitationsRepository = {
      findByToken: jest.fn().mockResolvedValue(null),
      markAccepted: jest.fn().mockResolvedValue(undefined),
      markExpired: jest.fn().mockResolvedValue(undefined),
    };
    staffInvitationsRepository = {
      findByToken: jest.fn().mockResolvedValue(null),
      markAccepted: jest.fn().mockResolvedValue(undefined),
      markExpired: jest.fn().mockResolvedValue(undefined),
    };
    customerInvitationService = {
      markInvitationExpired: jest.fn().mockResolvedValue(undefined),
    };
    customersRepository = {
      findById: jest.fn(),
      updateById: jest.fn().mockResolvedValue(undefined),
    };
    contactsRepository = { updateById: jest.fn().mockResolvedValue(undefined) };
    activitiesRepository = { create: jest.fn().mockResolvedValue(undefined) };
    mailService = { sendWelcome: jest.fn().mockResolvedValue(undefined) };
    userModel = {
      findOne: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({
            _id: userId,
            email: 'staff@helpdesk.io',
            name: 'Staff User',
            status: AccountStatus.ACTIVE,
            save: jest.fn().mockResolvedValue(undefined),
          }),
        }),
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AccountActivationService,
        { provide: InvitationsRepository, useValue: customerInvitationsRepository },
        { provide: CustomerInvitationService, useValue: customerInvitationService },
        { provide: StaffInvitationsRepository, useValue: staffInvitationsRepository },
        { provide: CustomersRepository, useValue: customersRepository },
        { provide: ContactsRepository, useValue: contactsRepository },
        { provide: CustomerActivitiesRepository, useValue: activitiesRepository },
        { provide: MailService, useValue: mailService },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, fallback?: unknown) => {
              if (key === 'invitation.expiresInHours') return 72;
              if (key === 'invitation.frontendUrl') return 'http://localhost:8080';
              return fallback;
            }),
          },
        },
        { provide: getModelToken(User.name), useValue: userModel },
      ],
    }).compile();

    service = module.get(AccountActivationService);
  });

  it('validates a pending staff token', async () => {
    staffInvitationsRepository.findByToken.mockResolvedValue({
      _id: invitationId,
      status: InvitationStatus.PENDING,
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(service.validateToken(token)).resolves.toEqual(
      expect.objectContaining({
        valid: true,
        status: 'valid',
        accountType: 'staff',
        expiresInHours: 72,
      }),
    );
  });

  it('returns invalid for unknown tokens', async () => {
    await expect(service.validateToken(token)).resolves.toEqual(
      expect.objectContaining({
        valid: false,
        status: 'invalid',
        errorCode: ACTIVATION_ERROR_CODES.INVALID,
        message: ACTIVATION_ERROR_MESSAGES[ACTIVATION_ERROR_CODES.INVALID],
      }),
    );
  });

  it('returns used for accepted tokens', async () => {
    staffInvitationsRepository.findByToken.mockResolvedValue({
      _id: invitationId,
      status: InvitationStatus.ACCEPTED,
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(service.validateToken(token)).resolves.toEqual(
      expect.objectContaining({
        valid: false,
        status: 'used',
        errorCode: ACTIVATION_ERROR_CODES.USED,
      }),
    );
  });

  it('activates a staff account and marks the invitation accepted', async () => {
    const save = jest.fn().mockResolvedValue(undefined);
    userModel.findOne.mockReturnValue({
      select: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: userId,
          email: 'staff@helpdesk.io',
          name: 'Staff User',
          status: AccountStatus.ACTIVE,
          save,
        }),
      }),
    });

    staffInvitationsRepository.findByToken.mockResolvedValue({
      _id: invitationId,
      userId,
      status: InvitationStatus.PENDING,
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(service.activateAccount(token, password)).resolves.toEqual({
      message: 'Account activated successfully. You can now sign in.',
    });
    expect(staffInvitationsRepository.markAccepted).toHaveBeenCalledWith(invitationId.toString());
    expect(save).toHaveBeenCalled();
  });

  it('activates a customer account from a valid token', async () => {
    const customerId = new Types.ObjectId();
    const contactId = new Types.ObjectId();
    const save = jest.fn().mockResolvedValue(undefined);

    customerInvitationsRepository.findByToken.mockResolvedValue({
      _id: invitationId,
      customerId,
      contactId,
      userId,
      status: InvitationStatus.PENDING,
      expiresAt: new Date(Date.now() + 60_000),
    });
    customersRepository.findById.mockResolvedValue({
      _id: customerId,
      status: AccountStatus.ACTIVE,
      companyName: 'Acme',
      name: 'Acme',
    });
    userModel.findOne.mockReturnValue({
      select: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: userId,
          email: 'client@acme.com',
          name: 'Client User',
          role: Role.CLIENT,
          status: AccountStatus.ACTIVE,
          save,
        }),
      }),
    });

    await expect(service.activateAccount(token, password)).resolves.toEqual({
      message: 'Account activated successfully. You can now sign in.',
    });
    expect(customerInvitationsRepository.markAccepted).toHaveBeenCalledWith(invitationId.toString());
    expect(mailService.sendWelcome).toHaveBeenCalled();
  });

  it('rejects reused staff tokens during activation', async () => {
    staffInvitationsRepository.findByToken.mockResolvedValue({
      _id: invitationId,
      userId,
      status: InvitationStatus.ACCEPTED,
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(service.activateAccount(token, password)).rejects.toMatchObject({
      response: {
        errorCode: ACTIVATION_ERROR_CODES.USED,
      },
    });
  });

  it('marks expired customer invitations through the invitation service', async () => {
    customerInvitationsRepository.findByToken.mockResolvedValue({
      _id: invitationId,
      customerId: new Types.ObjectId(),
      contactId: new Types.ObjectId(),
      userId,
      status: InvitationStatus.PENDING,
      expiresAt: new Date(Date.now() - 60_000),
    });

    await expect(service.activateAccount(token, password)).rejects.toMatchObject({
      response: {
        errorCode: ACTIVATION_ERROR_CODES.EXPIRED,
      },
    });

    expect(customerInvitationService.markInvitationExpired).toHaveBeenCalledWith(
      invitationId.toString(),
    );
    expect(customerInvitationsRepository.markExpired).not.toHaveBeenCalled();
  });
});
