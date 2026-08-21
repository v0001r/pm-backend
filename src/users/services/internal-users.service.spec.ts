jest.mock('../../auth/password-reset.helper', () => ({
  initiatePasswordResetForUser: jest.fn(),
}));

jest.mock('../../org/org.repository', () => ({
  OrgRepository: class OrgRepository {},
}));

jest.mock('../../tickets/schemas/ticket.schema', () => ({
  Ticket: class Ticket {},
}));

jest.mock('../schemas/user.schema', () => ({
  User: class User {},
}));

jest.mock('../repositories/users.repository', () => ({
  UsersRepository: class UsersRepository {},
}));

jest.mock('./staff-invitation.service', () => ({
  StaffInvitationService: class StaffInvitationService {},
}));

import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Types } from 'mongoose';
import { initiatePasswordResetForUser } from '../../auth/password-reset.helper';
import { AuditService } from '../../audit/audit.service';
import { AccountStatus, InvitationStatus, Role } from '../../common/enums';
import { MailService } from '../../mail/mail.service';
import { InternalUsersService } from './internal-users.service';
import { ACTIVATION_PENDING_PASSWORD_RESET_MESSAGE } from '../utils/user-activation.util';
import { INTERNAL_USER_DUPLICATE_MESSAGES } from '../utils/internal-user-uniqueness.util';

const mockInitiatePasswordResetForUser = initiatePasswordResetForUser as jest.MockedFunction<
  typeof initiatePasswordResetForUser
>;

describe('InternalUsersService.resetPassword', () => {
  const actor = { id: new Types.ObjectId().toString(), role: Role.ADMIN, email: 'admin@test.com' };
  const userId = new Types.ObjectId().toString();

  let service: InternalUsersService;
  let usersRepository: { findInternalById: jest.Mock };
  let staffInvitationService: { sendInvitation: jest.Mock };
  let auditService: { log: jest.Mock };

  beforeEach(() => {
    usersRepository = {
      findInternalById: jest.fn(),
    };
    staffInvitationService = {
      sendInvitation: jest.fn(),
    };
    auditService = {
      log: jest.fn().mockResolvedValue(undefined),
    };
    mockInitiatePasswordResetForUser.mockResolvedValue({
      message: 'A password reset link has been sent to the user email address.',
    });

    service = new InternalUsersService(
      usersRepository as never,
      {} as never,
      {} as never,
      staffInvitationService as never,
      auditService as unknown as AuditService,
      { get: jest.fn() } as unknown as ConfigService,
      { sendPasswordReset: jest.fn() } as unknown as MailService,
      {} as never,
      { countDocuments: jest.fn() } as never,
    );
  });

  it('keeps activation-pending users on Pending when reset password is requested', async () => {
    usersRepository.findInternalById.mockResolvedValue({
      _id: userId,
      email: 'staff@helpdesk.io',
      status: AccountStatus.ACTIVE,
      invitationStatus: InvitationStatus.PENDING,
    });

    await expect(service.resetPassword(userId, actor)).rejects.toThrow(
      new BadRequestException(ACTIVATION_PENDING_PASSWORD_RESET_MESSAGE),
    );

    expect(mockInitiatePasswordResetForUser).not.toHaveBeenCalled();
    expect(staffInvitationService.sendInvitation).not.toHaveBeenCalled();
  });

  it('sends a password reset link for activated users without changing invitation status', async () => {
    usersRepository.findInternalById.mockResolvedValue({
      _id: userId,
      email: 'staff@helpdesk.io',
      name: 'Staff User',
      status: AccountStatus.ACTIVE,
      invitationStatus: InvitationStatus.ACCEPTED,
    });

    await expect(service.resetPassword(userId, actor)).resolves.toEqual({
      message: 'A password reset link has been sent to the user email address.',
    });

    expect(mockInitiatePasswordResetForUser).toHaveBeenCalledTimes(1);
    expect(staffInvitationService.sendInvitation).not.toHaveBeenCalled();
    expect(auditService.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'Password Reset',
        newValue: { email: 'staff@helpdesk.io', invitationStatus: InvitationStatus.ACCEPTED },
      }),
    );
  });
});

describe('InternalUsersService duplicate validation', () => {
  const actor = { id: new Types.ObjectId().toString(), role: Role.ADMIN, email: 'admin@test.com' };
  const userId = new Types.ObjectId().toString();
  const otherUserId = new Types.ObjectId().toString();

  let service: InternalUsersService;
  let usersRepository: {
    existsByEmail: jest.Mock;
    existsByEmployeeId: jest.Mock;
    findInternalByPhone: jest.Mock;
    findInternalById: jest.Mock;
    create: jest.Mock;
    updateById: jest.Mock;
  };
  let sequencesRepository: { getNextEmployeeId: jest.Mock };
  let configService: { get: jest.Mock };

  beforeEach(() => {
    usersRepository = {
      existsByEmail: jest.fn().mockResolvedValue(null),
      existsByEmployeeId: jest.fn().mockResolvedValue(null),
      findInternalByPhone: jest.fn().mockResolvedValue(null),
      findInternalById: jest.fn(),
      create: jest.fn(),
      updateById: jest.fn(),
    };
    sequencesRepository = {
      getNextEmployeeId: jest.fn().mockResolvedValue('EMP-1001'),
    };
    configService = {
      get: jest.fn().mockReturnValue('auto'),
    };

    service = new InternalUsersService(
      usersRepository as never,
      {} as never,
      sequencesRepository as never,
      {} as never,
      { log: jest.fn() } as unknown as AuditService,
      configService as unknown as ConfigService,
      {} as unknown as MailService,
      {} as never,
      { countDocuments: jest.fn() } as never,
    );
  });

  it('returns field errors for duplicate email on create', async () => {
    usersRepository.existsByEmail.mockResolvedValue({ _id: otherUserId });

    await expect(
      service.create(
        {
          firstName: 'Jane',
          lastName: 'Doe',
          email: 'duplicate@helpdesk.io',
          phone: '9876543210',
          role: Role.STAFF,
        },
        actor,
      ),
    ).rejects.toMatchObject({
      response: {
        fieldErrors: {
          email: INTERNAL_USER_DUPLICATE_MESSAGES.email,
        },
      },
    });

    expect(usersRepository.create).not.toHaveBeenCalled();
  });

  it('returns multiple field errors for duplicate create values', async () => {
    usersRepository.existsByEmail.mockResolvedValue({ _id: otherUserId });
    usersRepository.findInternalByPhone.mockResolvedValue({ _id: otherUserId });
    usersRepository.existsByEmployeeId.mockResolvedValue({ _id: otherUserId });

    await expect(
      service.create(
        {
          firstName: 'Jane',
          lastName: 'Doe',
          email: 'duplicate@helpdesk.io',
          phone: '9876543210',
          employeeId: 'EMP-1001',
          role: Role.STAFF,
        },
        actor,
      ),
    ).rejects.toMatchObject({
      response: {
        fieldErrors: {
          email: INTERNAL_USER_DUPLICATE_MESSAGES.email,
          phone: INTERNAL_USER_DUPLICATE_MESSAGES.phone,
          employeeId: INTERNAL_USER_DUPLICATE_MESSAGES.employeeId,
        },
      },
    });
  });

  it('returns field errors for duplicate email on edit', async () => {
    usersRepository.findInternalById.mockResolvedValue({
      _id: userId,
      email: 'current@helpdesk.io',
      phone: '9123456789',
      employeeId: 'EMP-2001',
      role: Role.STAFF,
    });
    usersRepository.existsByEmail.mockResolvedValue({ _id: otherUserId });

    await expect(
      service.update(userId, { email: 'duplicate@helpdesk.io' }, actor),
    ).rejects.toMatchObject({
      response: {
        fieldErrors: {
          email: INTERNAL_USER_DUPLICATE_MESSAGES.email,
        },
      },
    });

    expect(usersRepository.updateById).not.toHaveBeenCalled();
  });
});
