import { InvitationStatus } from '../../common/enums';
import { isActivationInvitationExpired } from '../../auth/activation-token.util';
import { resolveCustomerInvitationStatus } from './customer-invitation-status.util';

describe('customer invitation status', () => {
  const now = new Date('2026-08-17T12:00:00.000Z');

  it('treats pending invitations past expiresAt as expired', () => {
    expect(
      resolveCustomerInvitationStatus(
        {
          _id: { toString: () => '1' },
          status: InvitationStatus.PENDING,
          expiresAt: new Date('2026-08-17T11:59:59.999Z'),
        },
        now,
      ),
    ).toBe(InvitationStatus.EXPIRED);
  });

  it('keeps pending invitations that have not reached expiresAt', () => {
    expect(
      resolveCustomerInvitationStatus(
        {
          _id: { toString: () => '1' },
          status: InvitationStatus.PENDING,
          expiresAt: new Date('2026-08-17T12:00:00.001Z'),
        },
        now,
      ),
    ).toBe(InvitationStatus.PENDING);
  });

  it('maps accepted invitations without re-evaluating expiry', () => {
    expect(
      resolveCustomerInvitationStatus(
        {
          _id: { toString: () => '1' },
          status: InvitationStatus.ACCEPTED,
          expiresAt: new Date('2026-08-17T11:00:00.000Z'),
        },
        now,
      ),
    ).toBe(InvitationStatus.ACCEPTED);
  });

  it('maps resent invitations that are still valid', () => {
    expect(
      resolveCustomerInvitationStatus(
        {
          _id: { toString: () => '1' },
          status: InvitationStatus.RESENT,
          expiresAt: new Date('2026-08-17T13:00:00.000Z'),
        },
        now,
      ),
    ).toBe(InvitationStatus.RESENT);
  });

  it('uses the shared expiry helper for expired invitation records', () => {
    const invitation = {
      _id: { toString: () => '1' },
      status: InvitationStatus.EXPIRED,
      expiresAt: new Date('2026-08-17T13:00:00.000Z'),
    };

    expect(isActivationInvitationExpired(invitation, now)).toBe(true);
    expect(resolveCustomerInvitationStatus(invitation, now)).toBe(InvitationStatus.EXPIRED);
  });
});
