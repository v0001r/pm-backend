import {
  ActivationInvitationRecord,
  isActivationInvitationExpired,
} from '../../auth/activation-token.util';
import { InvitationStatus } from '../../common/enums';

type InvitationStatusSource = Pick<ActivationInvitationRecord, 'status' | 'expiresAt'>;

export function resolveCustomerInvitationStatus(
  invitation: InvitationStatusSource,
  now: Date = new Date(),
): InvitationStatus {
  if (invitation.status === InvitationStatus.ACCEPTED) {
    return InvitationStatus.ACCEPTED;
  }

  if (isActivationInvitationExpired(invitation, now)) {
    return InvitationStatus.EXPIRED;
  }

  if (invitation.status === InvitationStatus.RESENT) {
    return InvitationStatus.RESENT;
  }

  if (invitation.status === InvitationStatus.PENDING) {
    return InvitationStatus.PENDING;
  }

  return invitation.status;
}
