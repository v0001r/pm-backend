jest.mock('../users/services/staff-invitation.service', () => ({
  StaffInvitationService: class StaffInvitationService {},
}));

jest.mock('../users/schemas/user.schema', () => ({
  User: class User {},
}));

jest.mock('../customers/repositories/contacts.repository', () => ({
  ContactsRepository: class ContactsRepository {},
}));

jest.mock('../customers/repositories/customers.repository', () => ({
  CustomersRepository: class CustomersRepository {},
}));

jest.mock('./password-reset.helper', () => ({
  initiatePasswordResetForUser: jest.fn().mockResolvedValue({
    message: 'A password reset link has been sent to the user email address.',
  }),
}));

jest.mock('../common/helpers/password.helper', () => ({
  comparePassword: jest.fn(),
  hashPassword: jest.fn(),
}));

import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Types } from 'mongoose';
import { comparePassword, hashPassword } from '../common/helpers/password.helper';
import { AccountStatus, Role } from '../common/enums';
import { MailService } from '../mail/mail.service';
import { StaffInvitationService } from '../users/services/staff-invitation.service';
import { INACTIVE_ACCOUNT_MESSAGE } from './auth-access.validator';
import { AuthService } from './auth.service';

const mockComparePassword = comparePassword as jest.MockedFunction<typeof comparePassword>;
const mockHashPassword = hashPassword as jest.MockedFunction<typeof hashPassword>;

describe('AuthService customer access control', () => {
  const customerId = new Types.ObjectId();
  const contactId = new Types.ObjectId();
  const userId = new Types.ObjectId();

  let service: AuthService;
  let userModel: {
    findOne: jest.Mock;
  };
  let refreshTokenModel: {
    findOne: jest.Mock;
    create: jest.Mock;
    updateMany: jest.Mock;
  };
  let passwordResetModel: { updateMany: jest.Mock; create: jest.Mock; findOne: jest.Mock };
  let jwtService: { signAsync: jest.Mock; verifyAsync: jest.Mock };
  let configService: { getOrThrow: jest.Mock; get: jest.Mock };
  let staffInvitationService: { markInvitationAccepted: jest.Mock };
  let mailService: { sendPasswordReset: jest.Mock };
  let customersRepository: { findById: jest.Mock };
  let contactsRepository: { findById: jest.Mock };

  let queryMock: { select: jest.Mock; exec: jest.Mock };

  const buildUser = (overrides: Record<string, unknown> = {}) => {
    const user = {
      _id: userId,
      name: 'Brooklyn Zoe',
      email: 'client@acme.com',
      role: Role.CLIENT,
      status: AccountStatus.ACTIVE,
      loginEnabled: true,
      password: 'hashed-password',
      mustChangePassword: false,
      customerId,
      contactId,
      lastLogin: undefined,
      save: jest.fn().mockResolvedValue(undefined),
      toObject: () => ({
        _id: userId,
        id: userId.toString(),
        name: 'Brooklyn Zoe',
        email: 'client@acme.com',
        role: Role.CLIENT,
        status: AccountStatus.ACTIVE,
        customerId,
        contactId,
      }),
      ...overrides,
    };
    return user;
  };

  const activeCustomer = () => ({
    status: AccountStatus.ACTIVE,
    portalEnabled: true,
  });

  const activeContact = () => ({
    status: AccountStatus.ACTIVE,
    portalAccess: true,
  });

  beforeEach(() => {
    mockComparePassword.mockReset();
    mockComparePassword.mockResolvedValue(true);
    mockHashPassword.mockReset();
    mockHashPassword.mockResolvedValue('new-hash');

    queryMock = {
      select: jest.fn().mockReturnThis(),
      exec: jest.fn(),
    };

    userModel = { findOne: jest.fn().mockReturnValue(queryMock) };
    refreshTokenModel = {
      findOne: jest.fn(),
      create: jest.fn().mockResolvedValue({ _id: new Types.ObjectId() }),
      updateMany: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
    };
    passwordResetModel = {
      findOne: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    };
    jwtService = {
      signAsync: jest.fn().mockResolvedValue('signed-token'),
      verifyAsync: jest.fn(),
    };
    configService = {
      getOrThrow: jest.fn((key: string) => {
        if (key === 'jwt.accessExpiresIn') return '15m';
        if (key === 'jwt.refreshExpiresIn') return '7d';
        if (key === 'jwt.accessSecret') return 'access-secret';
        if (key === 'jwt.refreshSecret') return 'refresh-secret';
        return 'value';
      }),
      get: jest.fn((key: string, fallback?: unknown) => {
        if (key === 'passwordReset.frontendUrl') return 'http://localhost:3000';
        return fallback;
      }),
    };
    staffInvitationService = { markInvitationAccepted: jest.fn() };
    mailService = { sendPasswordReset: jest.fn().mockResolvedValue(undefined) };
    customersRepository = { findById: jest.fn() };
    contactsRepository = { findById: jest.fn() };

    service = new AuthService(
      userModel as never,
      refreshTokenModel as never,
      passwordResetModel as never,
      jwtService as unknown as JwtService,
      configService as unknown as ConfigService,
      staffInvitationService as unknown as StaffInvitationService,
      mailService as unknown as MailService,
      customersRepository as never,
      contactsRepository as never,
    );
  });

  const setLoginUser = (user: ReturnType<typeof buildUser>) => {
    queryMock.exec.mockResolvedValue(user);
  };

  describe('login (primary account)', () => {
    it('allows an active primary customer account to obtain tokens', async () => {
      setLoginUser(buildUser());
      customersRepository.findById.mockResolvedValue(activeCustomer());
      contactsRepository.findById.mockResolvedValue(activeContact());

      const result = await service.login(
        { email: 'client@acme.com', password: 'Password@123' },
        { headers: {}, ip: '127.0.0.1' } as never,
      );

      expect(result.accessToken).toBe('signed-token');
      expect(result.refreshToken).toBe('signed-token');
      expect(customersRepository.findById).toHaveBeenCalledWith(customerId.toString());
      expect(contactsRepository.findById).toHaveBeenCalledWith(contactId.toString());
    });

    it('blocks a primary account when the parent customer is inactive', async () => {
      setLoginUser(buildUser());
      customersRepository.findById.mockResolvedValue({
        status: AccountStatus.INACTIVE,
        portalEnabled: true,
      });

      await expect(
        service.login(
          { email: 'client@acme.com', password: 'Password@123' },
          { headers: {}, ip: '127.0.0.1' } as never,
        ),
      ).rejects.toThrow(new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE));

      expect(refreshTokenModel.create).not.toHaveBeenCalled();
    });

    it('blocks a primary account when the parent customer no longer exists', async () => {
      setLoginUser(buildUser());
      customersRepository.findById.mockResolvedValue(null);

      await expect(
        service.login(
          { email: 'client@acme.com', password: 'Password@123' },
          { headers: {}, ip: '127.0.0.1' } as never,
        ),
      ).rejects.toThrow(new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE));
    });

    it('allows a reactivated customer to sign in again', async () => {
      setLoginUser(buildUser());
      customersRepository.findById.mockResolvedValue(activeCustomer());
      contactsRepository.findById.mockResolvedValue(activeContact());

      await expect(
        service.login(
          { email: 'client@acme.com', password: 'Password@123' },
          { headers: {}, ip: '127.0.0.1' } as never,
        ),
      ).resolves.toMatchObject({ accessToken: 'signed-token' });
    });
  });

  describe('login (additional/add account)', () => {
    it('allows an active additional account when customer and contact are active', async () => {
      setLoginUser(buildUser({ name: 'Jordan Rivera' }));
      customersRepository.findById.mockResolvedValue(activeCustomer());
      contactsRepository.findById.mockResolvedValue(activeContact());

      await expect(
        service.login(
          { email: 'jordan@acme.com', password: 'Password@123' },
          { headers: {}, ip: '127.0.0.1' } as never,
        ),
      ).resolves.toMatchObject({ accessToken: 'signed-token' });
    });

    it('blocks an additional account when the customer is inactive', async () => {
      setLoginUser(buildUser({ name: 'Jordan Rivera' }));
      customersRepository.findById.mockResolvedValue({
        status: AccountStatus.INACTIVE,
        portalEnabled: true,
      });

      await expect(
        service.login(
          { email: 'jordan@acme.com', password: 'Password@123' },
          { headers: {}, ip: '127.0.0.1' } as never,
        ),
      ).rejects.toThrow(new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE));
    });

    it('blocks an additional account when the linked contact is inactive', async () => {
      setLoginUser(buildUser({ name: 'Jordan Rivera' }));
      customersRepository.findById.mockResolvedValue(activeCustomer());
      contactsRepository.findById.mockResolvedValue({
        status: AccountStatus.INACTIVE,
        portalAccess: true,
      });

      await expect(
        service.login(
          { email: 'jordan@acme.com', password: 'Password@123' },
          { headers: {}, ip: '127.0.0.1' } as never,
        ),
      ).rejects.toThrow(new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE));
    });
  });

  describe('blocked user status', () => {
    it('blocks a client whose own user record is inactive', async () => {
      setLoginUser(buildUser({ status: AccountStatus.INACTIVE }));

      await expect(
        service.login(
          { email: 'client@acme.com', password: 'Password@123' },
          { headers: {}, ip: '127.0.0.1' } as never,
        ),
      ).rejects.toThrow(new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE));

      expect(customersRepository.findById).not.toHaveBeenCalled();
    });
  });

  describe('existing session validation', () => {
    it('rejects JWT validation when the customer is inactive', async () => {
      setLoginUser(buildUser());
      customersRepository.findById.mockResolvedValue({
        status: AccountStatus.INACTIVE,
        portalEnabled: true,
      });

      await expect(service.validateUserById(userId.toString())).rejects.toThrow(
        new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE),
      );
    });

    it('allows JWT validation for an active customer', async () => {
      setLoginUser(buildUser());
      customersRepository.findById.mockResolvedValue(activeCustomer());
      contactsRepository.findById.mockResolvedValue(activeContact());

      await expect(service.validateUserById(userId.toString())).resolves.toBeDefined();
    });

    it('rejects refresh and revokes the token family when the customer is inactive', async () => {
      setLoginUser(buildUser());
      customersRepository.findById.mockResolvedValue({
        status: AccountStatus.INACTIVE,
        portalEnabled: true,
      });

      const family = 'family-1';
      jwtService.verifyAsync.mockResolvedValue({
        sub: userId.toString(),
        email: 'client@acme.com',
        role: Role.CLIENT,
        type: 'refresh',
        family,
      });
      const stored = {
        tokenHash: 'hash',
        isRevoked: false,
        expiresAt: new Date(Date.now() + 60_000),
        family,
        save: jest.fn(),
      };
      refreshTokenModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(stored) });

      await expect(
        service.refresh({ refreshToken: 'valid-refresh-token' }, { headers: {} } as never),
      ).rejects.toThrow(new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE));

      expect(refreshTokenModel.updateMany).toHaveBeenCalledWith(
        { family },
        { isRevoked: true },
      );
    });
  });

  describe('resetPassword', () => {
    it('rejects expired reset tokens', async () => {
      passwordResetModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.resetPassword({ token: 'expired-token', password: 'Password@123' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('resets the password without changing invitation status', async () => {
      const save = jest.fn().mockResolvedValue(undefined);
      const resetRecord = {
        userId,
        usedAt: null as Date | null,
        save: jest.fn().mockResolvedValue(undefined),
      };

      passwordResetModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(resetRecord),
      });
      userModel.findOne.mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({
            _id: userId,
            isDeleted: false,
            password: 'old-hash',
            invitationStatus: 'Accepted',
            save,
          }),
        }),
      });

      const { hashPassword: hashPasswordMock } = jest.requireMock('../common/helpers/password.helper');
      hashPasswordMock.mockResolvedValue('new-hash');

      await expect(
        service.resetPassword({ token: 'valid-token', password: 'Password@123' }),
      ).resolves.toEqual({ message: 'Password reset successfully' });

      expect(save).toHaveBeenCalled();
      expect(resetRecord.save).toHaveBeenCalled();
      expect(staffInvitationService.markInvitationAccepted).not.toHaveBeenCalled();
    });
  });
});