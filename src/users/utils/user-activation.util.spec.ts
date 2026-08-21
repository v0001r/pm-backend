import { InvitationStatus } from '../../common/enums';
import {
  ACTIVATION_PENDING_PASSWORD_RESET_MESSAGE,
  canAdminResetPassword,
  isUserActivationPending,
} from './user-activation.util';

describe('user activation status helpers', () => {
  it('treats pending, not sent, expired and resent users as activation pending', () => {
    expect(isUserActivationPending(InvitationStatus.PENDING)).toBe(true);
    expect(isUserActivationPending(InvitationStatus.NOT_SENT)).toBe(true);
    expect(isUserActivationPending(InvitationStatus.EXPIRED)).toBe(true);
    expect(isUserActivationPending(InvitationStatus.RESENT)).toBe(true);
  });

  it('treats accepted users as activation complete', () => {
    expect(isUserActivationPending(InvitationStatus.ACCEPTED)).toBe(false);
    expect(canAdminResetPassword(InvitationStatus.ACCEPTED)).toBe(true);
  });

  it('blocks admin password reset while activation is pending', () => {
    expect(canAdminResetPassword(InvitationStatus.PENDING)).toBe(false);
    expect(ACTIVATION_PENDING_PASSWORD_RESET_MESSAGE).toContain('Resend the invitation');
  });
});
