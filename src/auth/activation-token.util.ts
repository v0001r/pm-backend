import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InvitationStatus } from '../common/enums';
import {
  ACTIVATION_ERROR_CODES,
  ACTIVATION_ERROR_MESSAGES,
  ActivationErrorCode,
} from './activation.constants';

export interface ActivationInvitationRecord {
  _id: { toString(): string };
  status: InvitationStatus;
  expiresAt: Date;
}

export class ActivationTokenException extends BadRequestException {
  constructor(code: ActivationErrorCode, message = ACTIVATION_ERROR_MESSAGES[code]) {
    super({
      message,
      errorCode: code,
      errors: [message],
    });
  }
}

export function normalizeActivationToken(token: string) {
  const trimmed = token.trim();
  if (!trimmed) {
    return '';
  }

  try {
    return decodeURIComponent(trimmed);
  } catch {
    return trimmed;
  }
}

export function getInvitationExpiryDate(configService: ConfigService) {
  const expiresInHours = configService.get<number>('invitation.expiresInHours', 72);
  return new Date(Date.now() + expiresInHours * 60 * 60 * 1000);
}

export function getInvitationExpiryHours(configService: ConfigService) {
  return configService.get<number>('invitation.expiresInHours', 72);
}

export function isActivationInvitationExpired(
  invitation: Pick<ActivationInvitationRecord, 'status' | 'expiresAt'>,
  now: Date = new Date(),
) {
  return (
    invitation.status === InvitationStatus.EXPIRED ||
    invitation.expiresAt.getTime() < now.getTime()
  );
}

export function assertActivationInvitationUsable(
  invitation: ActivationInvitationRecord | null | undefined,
  markExpired?: () => Promise<unknown>,
) {
  if (!invitation) {
    throw new ActivationTokenException(ACTIVATION_ERROR_CODES.INVALID);
  }

  if (invitation.status === InvitationStatus.ACCEPTED) {
    throw new ActivationTokenException(ACTIVATION_ERROR_CODES.USED);
  }

  if (isActivationInvitationExpired(invitation)) {
    if (markExpired) {
      void markExpired();
    }
    throw new ActivationTokenException(ACTIVATION_ERROR_CODES.EXPIRED);
  }
}
