import {
  CUSTOMER_EMAIL_VALIDATION_MESSAGE,
  FIELD_LIMITS,
  GLUED_EMAIL_TLD_PATTERN,
  WEBSITE_VALIDATION_MESSAGE,
} from '../constants/field-limits';

export const CUSTOMER_CONTACT_NAME_REGEX = /^[A-Za-z]+(?: [A-Za-z]+)*$/;
export const INTERNATIONAL_PHONE_ALLOWED_CHARS = /^\+?[0-9\s\-().]*$/;

const CUSTOMER_EMAIL_PATTERN =
  /^[a-z0-9._%+-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/;

export function isValidCustomerEmail(value: string) {
  const email = value.trim().toLowerCase();
  if (!CUSTOMER_EMAIL_PATTERN.test(email)) {
    return false;
  }

  const domain = email.split('@')[1] ?? '';
  const lastDot = domain.lastIndexOf('.');
  if (lastDot <= 0) {
    return false;
  }

  const tld = domain.slice(lastDot + 1);
  if (!/^[a-z]{2,63}$/.test(tld)) {
    return false;
  }

  return !GLUED_EMAIL_TLD_PATTERN.test(tld);
}

export function isValidInternationalPhone(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }

  if (/[A-Za-z]/.test(trimmed)) {
    return false;
  }

  if (!INTERNATIONAL_PHONE_ALLOWED_CHARS.test(trimmed)) {
    return false;
  }

  if (trimmed.includes('+') && !trimmed.startsWith('+')) {
    return false;
  }

  return /\d/.test(trimmed);
}

export function isValidWebsiteUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }

  try {
    const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(candidate);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return false;
    }

    return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i.test(url.hostname);
  } catch {
    return false;
  }
}

export function isValidOptionalText(value: string) {
  if (value.trim() === '') {
    return false;
  }

  return !/\s{2,}/.test(value);
}

export function isValidCustomerContactName(value: string) {
  const trimmed = value.trim();
  if (trimmed.length < FIELD_LIMITS.NAME_MIN || trimmed.length > FIELD_LIMITS.CUSTOMER_CONTACT_NAME_MAX) {
    return false;
  }

  if (!CUSTOMER_CONTACT_NAME_REGEX.test(trimmed)) {
    return false;
  }

  return !/\s{2,}/.test(trimmed);
}

export function isValidOptionalTitle(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }

  return trimmed.length >= FIELD_LIMITS.TITLE_MIN && trimmed.length <= FIELD_LIMITS.TITLE_MAX;
}

export {
  CUSTOMER_EMAIL_VALIDATION_MESSAGE,
  WEBSITE_VALIDATION_MESSAGE,
};
