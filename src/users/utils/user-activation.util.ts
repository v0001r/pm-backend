import { InvitationStatus } from '../../common/enums';

export const ACTIVATION_PENDING_PASSWORD_RESET_MESSAGE =
  'Cannot reset password until the user completes account activation. Resend the invitation instead.';

export function isUserActivationPending(
  invitationStatus: InvitationStatus | null | undefined,
): boolean {
  return invitationStatus !== InvitationStatus.ACCEPTED;
}

export function canAdminResetPassword(
  invitationStatus: InvitationStatus | null | undefined,
): boolean {
  return !isUserActivationPending(invitationStatus);
}
