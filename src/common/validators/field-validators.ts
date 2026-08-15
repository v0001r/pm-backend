import { Gender } from '../enums';
import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsDateString,
  IsEnum,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  Validate,
  ValidateIf,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import {
  CUSTOMER_EMAIL_VALIDATION_MESSAGE,
  FIELD_LIMITS,
  GLUED_EMAIL_TLD_PATTERN,
  WEBSITE_VALIDATION_MESSAGE,
  WHITESPACE_VALIDATION_MESSAGE,
  normalizeEmail,
  normalizeMobile,
} from '../constants/field-limits';

@ValidatorConstraint({ name: 'validPersonNameWhitespace', async: false })
class ValidPersonNameWhitespaceConstraint implements ValidatorConstraintInterface {
  validate(value: unknown) {
    if (typeof value !== 'string') {
      return false;
    }
    if (value.trim() === '') {
      return false;
    }
    return !/\s{2,}/.test(value);
  }

  defaultMessage() {
    return WHITESPACE_VALIDATION_MESSAGE;
  }
}

@ValidatorConstraint({ name: 'validEmployeeIdWhitespace', async: false })
class ValidEmployeeIdWhitespaceConstraint implements ValidatorConstraintInterface {
  validate(value: unknown) {
    if (value === null || value === undefined || value === '') {
      return true;
    }
    if (typeof value !== 'string') {
      return false;
    }
    if (value.trim() === '') {
      return false;
    }
    return !/\s/.test(value);
  }

  defaultMessage() {
    return WHITESPACE_VALIDATION_MESSAGE;
  }
}

function trimString(value: unknown) {
  return typeof value === 'string' ? value.trim() : value;
}

@ValidatorConstraint({ name: 'validWhitespaceText', async: false })
class ValidWhitespaceTextConstraint implements ValidatorConstraintInterface {
  validate(value: unknown) {
    if (typeof value !== 'string') {
      return false;
    }
    if (value.trim() === '') {
      return false;
    }
    return !/\s{2,}/.test(value);
  }

  defaultMessage() {
    return WHITESPACE_VALIDATION_MESSAGE;
  }
}

@ValidatorConstraint({ name: 'validCustomerEmail', async: false })
class ValidCustomerEmailConstraint implements ValidatorConstraintInterface {
  validate(value: unknown) {
    if (typeof value !== 'string') {
      return false;
    }

    const email = value.trim().toLowerCase();
    const emailPattern =
      /^[a-z0-9._%+-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;
    if (!emailPattern.test(email)) {
      return false;
    }

    const [, domain = ''] = email.split('@');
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

  defaultMessage() {
    return CUSTOMER_EMAIL_VALIDATION_MESSAGE;
  }
}

@ValidatorConstraint({ name: 'validInternationalPhone', async: false })
class ValidInternationalPhoneConstraint implements ValidatorConstraintInterface {
  validate(value: unknown) {
    if (typeof value !== 'string') {
      return false;
    }

    const trimmed = value.trim();
    if (!trimmed) {
      return false;
    }

    if (!/^[+]?[\d\s().-]+$/.test(trimmed)) {
      return false;
    }

    return /\d/.test(trimmed);
  }

  defaultMessage() {
    return 'Please enter a valid phone number.';
  }
}

@ValidatorConstraint({ name: 'validWebsite', async: false })
class ValidWebsiteConstraint implements ValidatorConstraintInterface {
  validate(value: unknown) {
    if (typeof value !== 'string') {
      return false;
    }

    const url = value.trim();
    if (!url) {
      return false;
    }

    const candidate = /^https?:\/\//i.test(url) ? url : `https://${url}`;

    try {
      const parsed = new URL(candidate);
      return Boolean(parsed.hostname.includes('.'));
    } catch {
      return false;
    }
  }

  defaultMessage() {
    return WEBSITE_VALIDATION_MESSAGE;
  }
}

@ValidatorConstraint({ name: 'validOptionalDate', async: false })
class ValidOptionalDateConstraint implements ValidatorConstraintInterface {
  validate(value: unknown) {
    if (typeof value !== 'string') {
      return false;
    }

    const trimmed = value.trim();
    if (!trimmed) {
      return false;
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [year, month, day] = trimmed.split('-').map(Number);
      const date = new Date(year, month - 1, day);
      return (
        date.getFullYear() === year &&
        date.getMonth() === month - 1 &&
        date.getDate() === day
      );
    }

    const parsed = new Date(trimmed);
    return !Number.isNaN(parsed.getTime());
  }

  defaultMessage() {
    return 'Please enter a valid date.';
  }
}

function emptyStringToNullTransform() {
  return Transform(({ value }) => (value === '' ? null : value));
}

function optionalFieldDecorators(nullable = false) {
  const decorators: Array<ClassDecorator | PropertyDecorator | MethodDecorator> = [
    IsOptional(),
    ValidateIf((_, value) => value !== '' && value != null),
  ];

  if (nullable) {
    decorators.unshift(emptyStringToNullTransform());
  }

  return decorators;
}

export function IsValidEmailField(options?: { optional?: boolean }) {
  const decorators: Array<ClassDecorator | PropertyDecorator | MethodDecorator> = [
    Transform(({ value }) => normalizeEmail(value)),
    IsString(),
  ];

  if (options?.optional) {
    decorators.push(
      IsOptional(),
      ValidateIf((_, value) => value !== '' && value != null),
    );
  } else {
    decorators.push(IsNotEmpty({ message: 'Email is required' }));
  }

  decorators.push(
    IsEmail({}, { message: 'Enter a valid email address' }),
    MaxLength(FIELD_LIMITS.EMAIL_MAX, { message: 'Email cannot exceed 100 characters' }),
  );

  return applyDecorators(...decorators);
}

export function IsCompanyNameField(options?: { optional?: boolean }) {
  const decorators: Array<ClassDecorator | PropertyDecorator | MethodDecorator> = [
    IsString(),
    Validate(ValidWhitespaceTextConstraint),
    Transform(({ value }) => trimString(value)),
  ];

  if (options?.optional) {
    decorators.push(
      IsOptional(),
      ValidateIf((_, value) => value !== '' && value != null),
    );
  } else {
    decorators.push(IsNotEmpty({ message: WHITESPACE_VALIDATION_MESSAGE }));
  }

  return applyDecorators(...decorators);
}

export function IsCustomerEmailField(options?: { optional?: boolean }) {
  const decorators: Array<ClassDecorator | PropertyDecorator | MethodDecorator> = [
    Transform(({ value }) => normalizeEmail(value)),
    IsString(),
    Validate(ValidCustomerEmailConstraint),
  ];

  if (options?.optional) {
    decorators.push(
      IsOptional(),
      ValidateIf((_, value) => value !== '' && value != null),
    );
  } else {
    decorators.push(IsNotEmpty({ message: CUSTOMER_EMAIL_VALIDATION_MESSAGE }));
  }

  decorators.push(
    MaxLength(FIELD_LIMITS.EMAIL_MAX, { message: CUSTOMER_EMAIL_VALIDATION_MESSAGE }),
  );

  return applyDecorators(...decorators);
}

export function IsInternationalPhoneField(options?: { optional?: boolean }) {
  const decorators: Array<ClassDecorator | PropertyDecorator | MethodDecorator> = [
    Transform(({ value }) => trimString(value)),
    IsString(),
    Validate(ValidInternationalPhoneConstraint),
  ];

  if (options?.optional) {
    decorators.push(
      IsOptional(),
      ValidateIf((_, value) => value !== '' && value != null),
    );
  } else {
    decorators.push(IsNotEmpty({ message: 'Phone number is required' }));
  }

  return applyDecorators(...decorators);
}

export function IsWebsiteField(options?: { optional?: boolean }) {
  const decorators: Array<ClassDecorator | PropertyDecorator | MethodDecorator> = [
    Transform(({ value }) => trimString(value)),
    IsString(),
    Validate(ValidWebsiteConstraint),
  ];

  if (options?.optional !== false) {
    decorators.push(
      IsOptional(),
      ValidateIf((_, value) => value !== '' && value != null),
    );
  }

  return applyDecorators(...decorators);
}

export function IsOptionalAddressField(options?: { nullable?: boolean }) {
  const decorators: Array<ClassDecorator | PropertyDecorator | MethodDecorator> = [
    IsString(),
    Validate(ValidWhitespaceTextConstraint),
    ...optionalFieldDecorators(options?.nullable),
  ];

  return applyDecorators(...decorators);
}

export function IsOptionalGenderField(options?: { nullable?: boolean }) {
  const decorators: Array<ClassDecorator | PropertyDecorator | MethodDecorator> = [
    ...optionalFieldDecorators(options?.nullable),
    IsEnum(Gender, { message: 'Please select a valid gender.' }),
  ];

  return applyDecorators(...decorators);
}

export function IsOptionalDateField(options?: { nullable?: boolean }) {
  const decorators: Array<ClassDecorator | PropertyDecorator | MethodDecorator> = [
    IsString(),
    ...optionalFieldDecorators(options?.nullable),
    IsDateString({}, { message: 'Please enter a valid date.' }),
    Validate(ValidOptionalDateConstraint),
  ];

  return applyDecorators(...decorators);
}

export function IsOptionalMongoIdField(options?: { nullable?: boolean }) {
  const decorators: Array<ClassDecorator | PropertyDecorator | MethodDecorator> = [
    ...optionalFieldDecorators(options?.nullable),
    IsMongoId({ message: 'Please enter a valid user id.' }),
  ];

  return applyDecorators(...decorators);
}

export function IsPersonNameField(options?: { optional?: boolean; field?: string }) {
  const label = options?.field ?? 'Name';
  const decorators: Array<ClassDecorator | PropertyDecorator | MethodDecorator> = [IsString()];

  if (options?.optional) {
    decorators.push(
      IsOptional(),
      ValidateIf((_, value) => value !== '' && value != null),
    );
  } else {
    decorators.push(IsNotEmpty({ message: `${label} is required` }));
  }

  decorators.push(
    MinLength(FIELD_LIMITS.NAME_MIN, { message: `${label} must be at least 3 characters` }),
    MaxLength(FIELD_LIMITS.NAME_MAX, { message: `${label} cannot exceed 50 characters` }),
  );

  return applyDecorators(...decorators);
}

export function IsInternalUserNameField(options?: { optional?: boolean; field?: string }) {
  const label = options?.field ?? 'Name';
  const decorators: Array<ClassDecorator | PropertyDecorator | MethodDecorator> = [
    IsString(),
    Validate(ValidPersonNameWhitespaceConstraint),
    Transform(({ value }) => trimString(value)),
  ];

  if (options?.optional) {
    decorators.push(
      IsOptional(),
      ValidateIf((_, value) => value !== '' && value != null),
    );
  } else {
    decorators.push(IsNotEmpty({ message: `${label} is required` }));
  }

  decorators.push(
    MinLength(FIELD_LIMITS.NAME_MIN, { message: `${label} must be at least 3 characters` }),
    MaxLength(FIELD_LIMITS.NAME_MAX, { message: `${label} cannot exceed 50 characters` }),
  );

  return applyDecorators(...decorators);
}

export function IsEmployeeIdField(options?: { optional?: boolean }) {
  const decorators: Array<ClassDecorator | PropertyDecorator | MethodDecorator> = [
    IsString(),
    Validate(ValidEmployeeIdWhitespaceConstraint),
  ];

  if (options?.optional) {
    decorators.push(
      IsOptional(),
      ValidateIf((_, value) => value !== '' && value != null),
    );
  }

  return applyDecorators(...decorators);
}

export function IsTitleField(options?: { optional?: boolean }) {
  const decorators: Array<ClassDecorator | PropertyDecorator | MethodDecorator> = [IsString()];

  if (options?.optional) {
    decorators.push(
      IsOptional(),
      ValidateIf((_, value) => value !== '' && value != null),
    );
  } else {
    decorators.push(IsNotEmpty({ message: 'Title is required' }));
  }

  decorators.push(
    MinLength(FIELD_LIMITS.TITLE_MIN, { message: 'Title must be at least 3 characters' }),
    MaxLength(FIELD_LIMITS.TITLE_MAX, { message: 'Title cannot exceed 100 characters' }),
  );

  return applyDecorators(...decorators);
}

export function IsSubjectField(options?: { optional?: boolean }) {
  const decorators: Array<ClassDecorator | PropertyDecorator | MethodDecorator> = [IsString()];

  if (options?.optional) {
    decorators.push(IsOptional());
  } else {
    decorators.push(IsNotEmpty({ message: 'Subject is required' }));
  }

  decorators.push(
    MinLength(FIELD_LIMITS.SUBJECT_MIN, { message: 'Subject must be at least 3 characters' }),
    MaxLength(FIELD_LIMITS.SUBJECT_MAX, { message: 'Subject cannot exceed 250 characters' }),
  );

  return applyDecorators(...decorators);
}

export function IsMobileField(options?: { optional?: boolean }) {
  const decorators: Array<ClassDecorator | PropertyDecorator | MethodDecorator> = [
    Transform(({ value }) => normalizeMobile(value)),
    IsString(),
  ];

  if (options?.optional) {
    decorators.push(
      IsOptional(),
      ValidateIf((_, value) => value !== '' && value != null),
    );
  } else {
    decorators.push(IsNotEmpty({ message: 'Mobile number is required' }));
  }

  decorators.push(
    Matches(FIELD_LIMITS.MOBILE_REGEX, {
      message: 'Enter a valid 10-digit mobile number starting with 6, 7, 8, or 9',
    }),
  );

  return applyDecorators(...decorators);
}
