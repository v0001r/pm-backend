import { InvitationStatus } from '../common/enums';
import {
  ACTIVATION_ERROR_CODES,
  ACTIVATION_ERROR_MESSAGES,
} from './activation.constants';
import {
  ActivationTokenException,
  assertActivationInvitationUsable,
  isActivationInvitationExpired,
  normalizeActivationToken,
} from './activation-token.util';

describe('activation-token.util', () => {
  it('normalizes URL-encoded tokens', () => {
    expect(normalizeActivationToken('abc%20123')).toBe('abc 123');
  });

  it('rejects missing invitations as invalid', () => {
    expect(() => assertActivationInvitationUsable(null)).toThrow(
      new ActivationTokenException(ACTIVATION_ERROR_CODES.INVALID),
    );
  });

  it('rejects already-used invitations', () => {
    expect(() =>
      assertActivationInvitationUsable({
        _id: { toString: () => '1' },
        status: InvitationStatus.ACCEPTED,
        expiresAt: new Date(Date.now() + 60_000),
      }),
    ).toThrow(new ActivationTokenException(ACTIVATION_ERROR_CODES.USED));
  });

  it('rejects expired invitations and marks them expired', async () => {
    const markExpired = jest.fn().mockResolvedValue(undefined);

    expect(() =>
      assertActivationInvitationUsable(
        {
          _id: { toString: () => '1' },
          status: InvitationStatus.PENDING,
          expiresAt: new Date(Date.now() - 60_000),
        },
        markExpired,
      ),
    ).toThrow(new ActivationTokenException(ACTIVATION_ERROR_CODES.EXPIRED));

    expect(markExpired).toHaveBeenCalled();
  });

  it('detects expiry from expiresAt using UTC comparison', () => {
    const now = new Date('2026-08-17T12:00:00.000Z');

    expect(
      isActivationInvitationExpired(
        {
          status: InvitationStatus.PENDING,
          expiresAt: new Date('2026-08-17T11:59:59.999Z'),
        },
        now,
      ),
    ).toBe(true);

    expect(
      isActivationInvitationExpired(
        {
          status: InvitationStatus.PENDING,
          expiresAt: new Date('2026-08-17T12:00:00.000Z'),
        },
        now,
      ),
    ).toBe(false);
  });

  it('rejects superseded invitations as expired', () => {
    expect(() =>
      assertActivationInvitationUsable({
        _id: { toString: () => '1' },
        status: InvitationStatus.EXPIRED,
        expiresAt: new Date(Date.now() + 60_000),
      }),
    ).toThrow(
      new ActivationTokenException(
        ACTIVATION_ERROR_CODES.EXPIRED,
        ACTIVATION_ERROR_MESSAGES[ACTIVATION_ERROR_CODES.EXPIRED],
      ),
    );
  });

  it('allows pending invitations that have not expired', () => {
    expect(() =>
      assertActivationInvitationUsable({
        _id: { toString: () => '1' },
        status: InvitationStatus.PENDING,
        expiresAt: new Date(Date.now() + 60_000),
      }),
    ).not.toThrow();
  });
});
