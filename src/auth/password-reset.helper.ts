import { ConfigService } from '@nestjs/config';
import { Model, Types } from 'mongoose';
import { generateSecureToken, hashToken } from '../common/helpers/token.helper';
import { MailService } from '../mail/mail.service';
import { PasswordResetTokenDocument } from './schemas/password-reset-token.schema';

export interface PasswordResetUserRef {
  _id: Types.ObjectId;
  email: string;
  name?: string;
  firstName?: string;
}

export async function initiatePasswordResetForUser(
  user: PasswordResetUserRef,
  deps: {
    passwordResetModel: Model<PasswordResetTokenDocument>;
    mailService: MailService;
    configService: ConfigService;
  },
) {
  const { passwordResetModel, mailService, configService } = deps;
  const rawToken = generateSecureToken();
  const expiresAt = new Date(
    Date.now() +
      configService.get<number>('passwordReset.expiresInMinutes', 30) * 60 * 1000,
  );

  await passwordResetModel.updateMany(
    { userId: user._id, usedAt: null },
    { usedAt: new Date() },
  );

  await passwordResetModel.create({
    userId: user._id,
    tokenHash: hashToken(rawToken),
    expiresAt,
  });

  const frontendUrl = configService.get<string>('passwordReset.frontendUrl');
  const resetUrl = `${frontendUrl}/reset-password?token=${rawToken}`;

  await mailService.sendPasswordReset(user.email, {
    name: user.name ?? user.firstName ?? user.email,
    resetUrl,
  });

  if (process.env.NODE_ENV !== 'production') {
    console.log(`[password-reset] ${user.email}: ${resetUrl}`);
  }

  return {
    message: 'A password reset link has been sent to the user email address.',
  };
}
