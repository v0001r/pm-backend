import { Types } from 'mongoose';
import {
  assertInternalUserUniqueFields,
  INTERNAL_USER_DUPLICATE_MESSAGES,
  InternalUserFieldValidationException,
  isSamePhoneValue,
  mapInternalUserDuplicateKeyError,
  normalizeComparablePhone,
} from './internal-user-uniqueness.util';

describe('assertInternalUserUniqueFields', () => {
  const currentUserId = new Types.ObjectId().toString();
  const otherUserId = new Types.ObjectId().toString();

  let usersRepository: {
    existsByEmail: jest.Mock;
    existsByEmployeeId: jest.Mock;
    findInternalByPhone: jest.Mock;
  };

  beforeEach(() => {
    usersRepository = {
      existsByEmail: jest.fn().mockResolvedValue(null),
      existsByEmployeeId: jest.fn().mockResolvedValue(null),
      findInternalByPhone: jest.fn().mockResolvedValue(null),
    };
  });

  it('allows unchanged values for the current user during edit', async () => {
    await expect(
      assertInternalUserUniqueFields(usersRepository, {}, currentUserId),
    ).resolves.toBeUndefined();

    expect(usersRepository.existsByEmail).not.toHaveBeenCalled();
    expect(usersRepository.existsByEmployeeId).not.toHaveBeenCalled();
    expect(usersRepository.findInternalByPhone).not.toHaveBeenCalled();
  });

  it('blocks duplicate email from another active user', async () => {
    usersRepository.existsByEmail.mockResolvedValue({ _id: otherUserId });

    await expect(
      assertInternalUserUniqueFields(
        usersRepository,
        { email: 'duplicate@helpdesk.io' },
        currentUserId,
      ),
    ).rejects.toMatchObject({
      response: {
        fieldErrors: {
          email: INTERNAL_USER_DUPLICATE_MESSAGES.email,
        },
      },
    });
  });

  it('allows email reused from a deleted user because only active users are checked', async () => {
    usersRepository.existsByEmail.mockResolvedValue(null);

    await expect(
      assertInternalUserUniqueFields(
        usersRepository,
        { email: 'released@helpdesk.io' },
        currentUserId,
      ),
    ).resolves.toBeUndefined();
  });

  it('blocks duplicate mobile from another internal user', async () => {
    usersRepository.findInternalByPhone.mockResolvedValue({ _id: otherUserId });

    await expect(
      assertInternalUserUniqueFields(
        usersRepository,
        { phone: '9876543210' },
        currentUserId,
      ),
    ).rejects.toMatchObject({
      response: {
        fieldErrors: {
          phone: INTERNAL_USER_DUPLICATE_MESSAGES.phone,
        },
      },
    });
  });

  it('allows mobile reused from a customer contact because cross-module checks are not enforced', async () => {
    await expect(
      assertInternalUserUniqueFields(
        usersRepository,
        { phone: '9876543210' },
        currentUserId,
      ),
    ).resolves.toBeUndefined();

    expect(usersRepository.findInternalByPhone).toHaveBeenCalledWith('9876543210', currentUserId);
  });

  it('blocks duplicate employee ID from another active user', async () => {
    usersRepository.existsByEmployeeId.mockResolvedValue({ _id: otherUserId });

    await expect(
      assertInternalUserUniqueFields(
        usersRepository,
        { employeeId: 'EMP-1001' },
        currentUserId,
      ),
    ).rejects.toMatchObject({
      response: {
        fieldErrors: {
          employeeId: INTERNAL_USER_DUPLICATE_MESSAGES.employeeId,
        },
      },
    });
  });

  it('returns multiple field errors when more than one value conflicts', async () => {
    usersRepository.existsByEmail.mockResolvedValue({ _id: otherUserId });
    usersRepository.findInternalByPhone.mockResolvedValue({ _id: otherUserId });

    await expect(
      assertInternalUserUniqueFields(usersRepository, {
        email: 'duplicate@helpdesk.io',
        phone: '9876543210',
      }),
    ).rejects.toMatchObject({
      response: {
        fieldErrors: {
          email: INTERNAL_USER_DUPLICATE_MESSAGES.email,
          phone: INTERNAL_USER_DUPLICATE_MESSAGES.phone,
        },
      },
    });
  });

  it('treats equivalent phone formatting as unchanged', () => {
    expect(isSamePhoneValue('9876543210', '+91 98765 43210')).toBe(true);
  });

  it('normalizes country-code phone numbers for duplicate checks', () => {
    expect(normalizeComparablePhone('+91 9876543210')).toBe('9876543210');
    expect(normalizeComparablePhone('919876543210')).toBe('9876543210');
  });
});

describe('mapInternalUserDuplicateKeyError', () => {
  it('maps duplicate email index errors to field validation', () => {
    expect(
      mapInternalUserDuplicateKeyError({
        keyPattern: { email: 1 },
      } as never),
    ).toEqual({
      email: INTERNAL_USER_DUPLICATE_MESSAGES.email,
    });
  });

  it('maps duplicate employee ID index errors to field validation', () => {
    expect(
      mapInternalUserDuplicateKeyError({
        keyPattern: { employeeId: 1 },
      } as never),
    ).toEqual({
      employeeId: INTERNAL_USER_DUPLICATE_MESSAGES.employeeId,
    });
  });

  it('returns multiple field errors when the index includes multiple keys', () => {
    expect(
      mapInternalUserDuplicateKeyError({
        keyPattern: { email: 1, employeeId: 1 },
      } as never),
    ).toEqual({
      email: INTERNAL_USER_DUPLICATE_MESSAGES.email,
      employeeId: INTERNAL_USER_DUPLICATE_MESSAGES.employeeId,
    });
  });
});

describe('InternalUserFieldValidationException', () => {
  it('uses the required duplicate message text', () => {
    const exception = new InternalUserFieldValidationException({
      email: INTERNAL_USER_DUPLICATE_MESSAGES.email,
      phone: INTERNAL_USER_DUPLICATE_MESSAGES.phone,
      employeeId: INTERNAL_USER_DUPLICATE_MESSAGES.employeeId,
    });

    expect(exception.getResponse()).toEqual({
      message: INTERNAL_USER_DUPLICATE_MESSAGES.email,
      fieldErrors: {
        email: INTERNAL_USER_DUPLICATE_MESSAGES.email,
        phone: INTERNAL_USER_DUPLICATE_MESSAGES.phone,
        employeeId: INTERNAL_USER_DUPLICATE_MESSAGES.employeeId,
      },
      errors: [
        INTERNAL_USER_DUPLICATE_MESSAGES.email,
        INTERNAL_USER_DUPLICATE_MESSAGES.phone,
        INTERNAL_USER_DUPLICATE_MESSAGES.employeeId,
      ],
    });
  });
});
