import { hashToken } from '../common/helpers/token.helper';
import { initiatePasswordResetForUser } from './password-reset.helper';

jest.mock('../common/helpers/token.helper', () => ({
  generateSecureToken: jest.fn(() => 'reset-token'),
  hashToken: jest.fn(() => 'reset-token-hash'),
}));

describe('password reset workflow', () => {
  it('creates a reset token and sends the reset email', async () => {
    const passwordResetModel = {
      updateMany: jest.fn().mockResolvedValue(undefined),
      create: jest.fn().mockResolvedValue(undefined),
      findOne: jest.fn(),
    };
    const mailService = {
      sendPasswordReset: jest.fn().mockResolvedValue(undefined),
    };
    const configService = {
      get: jest.fn((key: string, fallback?: unknown) => {
        if (key === 'passwordReset.expiresInMinutes') return 30;
        if (key === 'passwordReset.frontendUrl') return 'http://localhost:8080';
        return fallback;
      }),
    };

    await expect(
      initiatePasswordResetForUser(
        {
          _id: { toString: () => userId } as never,
          email: 'staff@helpdesk.io',
          name: 'Staff User',
        },
        {
          passwordResetModel: passwordResetModel as never,
          mailService: mailService as never,
          configService: configService as never,
        },
      ),
    ).resolves.toEqual({
      message: 'A password reset link has been sent to the user email address.',
    });

    expect(passwordResetModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: expect.anything(),
        tokenHash: 'reset-token-hash',
      }),
    );
    expect(mailService.sendPasswordReset).toHaveBeenCalledWith(
      'staff@helpdesk.io',
      expect.objectContaining({
        resetUrl: 'http://localhost:8080/reset-password?token=reset-token',
      }),
    );
  });
});
