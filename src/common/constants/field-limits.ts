export const FIELD_LIMITS = {
  EMAIL_MAX: 100,
  NAME_MIN: 3,
  NAME_MAX: 50,
  CUSTOMER_CONTACT_NAME_MAX: 75,
  TITLE_MIN: 3,
  TITLE_MAX: 100,
  SUBJECT_MIN: 3,
  SUBJECT_MAX: 250,
  PROJECT_NAME_MAX: 120,
  MOBILE_LENGTH: 10,
  MOBILE_REGEX: /^[6-9]\d{9}$/,
  MOBILE_MAX_DIGITS: 16,
} as const;

export const WHITESPACE_VALIDATION_MESSAGE =
  'Please enter a valid value. Empty or consecutive spaces are not allowed.';

export const CUSTOMER_EMAIL_VALIDATION_MESSAGE = 'Please enter a valid email address.';

export const WEBSITE_VALIDATION_MESSAGE = 'Please enter a valid website URL.';

export const GLUED_EMAIL_TLD_PATTERN =
  /^(com|net|org|edu|gov|info|co|io|in|uk|us|au|de|fr|me|tv|biz)([a-z]{2,})$/i;

export function normalizeEmail(value: unknown): string | unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

export function normalizeMobile(value: unknown): string | unknown {
  if (typeof value !== 'string') return value;
  const digits = value.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits;
}

export function normalizePhoneDigits(value: unknown): string {
  if (typeof value !== 'string') {
    return '';
  }
  return value.replace(/\D/g, '');
}
