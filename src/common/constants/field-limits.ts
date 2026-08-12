export const FIELD_LIMITS = {
  EMAIL_MAX: 100,
  NAME_MIN: 3,
  NAME_MAX: 50,
  TITLE_MIN: 3,
  TITLE_MAX: 100,
  SUBJECT_MIN: 3,
  SUBJECT_MAX: 250,
  MOBILE_LENGTH: 10,
  MOBILE_REGEX: /^[6-9]\d{9}$/,
} as const;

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
