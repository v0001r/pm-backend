import { ConflictException } from '@nestjs/common';
import { normalizePhoneDigits } from '../../common/constants/field-limits';

export const INTERNAL_USER_DUPLICATE_MESSAGES = {
  email: 'Email address already exists.',
  phone: 'Mobile number already exists.',
  employeeId: 'Employee ID already exists.',
} as const;

export type InternalUserUniqueField = keyof typeof INTERNAL_USER_DUPLICATE_MESSAGES;

export interface InternalUserUniquenessReader {
  existsByEmail(email: string, excludeUserId?: string): Promise<{ _id?: unknown } | null>;
  existsByEmployeeId(employeeId: string, excludeUserId?: string): Promise<{ _id?: unknown } | null>;
  findInternalByPhone(phone: string, excludeUserId?: string): Promise<{ _id?: unknown } | null>;
}

export class InternalUserFieldValidationException extends ConflictException {
  constructor(fieldErrors: Partial<Record<InternalUserUniqueField, string>>) {
    const errors = Object.values(fieldErrors);
    super({
      message: errors[0] ?? 'Validation failed',
      fieldErrors,
      errors,
    });
  }
}

export function normalizeComparablePhone(value: string) {
  const digits = normalizePhoneDigits(value);
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits;
}

export function isSamePhoneValue(nextPhone: string, currentPhone: string) {
  return normalizeComparablePhone(nextPhone) === normalizeComparablePhone(currentPhone);
}

export function mapInternalUserDuplicateKeyError(
  error: { keyPattern?: Record<string, number> },
): Partial<Record<InternalUserUniqueField, string>> {
  const keyPattern = error.keyPattern;
  const fieldErrors: Partial<Record<InternalUserUniqueField, string>> = {};

  if (keyPattern?.email) {
    fieldErrors.email = INTERNAL_USER_DUPLICATE_MESSAGES.email;
  }
  if (keyPattern?.employeeId) {
    fieldErrors.employeeId = INTERNAL_USER_DUPLICATE_MESSAGES.employeeId;
  }
  if (keyPattern?.phone) {
    fieldErrors.phone = INTERNAL_USER_DUPLICATE_MESSAGES.phone;
  }

  return fieldErrors;
}

export async function assertInternalUserUniqueFields(
  usersRepository: InternalUserUniquenessReader,
  fields: {
    email?: string;
    phone?: string;
    employeeId?: string | null;
  },
  excludeUserId?: string,
) {
  const fieldErrors: Partial<Record<InternalUserUniqueField, string>> = {};

  if (fields.email !== undefined) {
    if (await usersRepository.existsByEmail(fields.email, excludeUserId)) {
      fieldErrors.email = INTERNAL_USER_DUPLICATE_MESSAGES.email;
    }
  }

  if (fields.employeeId) {
    if (await usersRepository.existsByEmployeeId(fields.employeeId, excludeUserId)) {
      fieldErrors.employeeId = INTERNAL_USER_DUPLICATE_MESSAGES.employeeId;
    }
  }

  if (fields.phone !== undefined && fields.phone.trim()) {
    const existingUser = await usersRepository.findInternalByPhone(fields.phone, excludeUserId);
    if (existingUser) {
      fieldErrors.phone = INTERNAL_USER_DUPLICATE_MESSAGES.phone;
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    throw new InternalUserFieldValidationException(fieldErrors);
  }
}
