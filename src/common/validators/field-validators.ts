import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { FIELD_LIMITS, normalizeEmail, normalizeMobile } from '../constants/field-limits';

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
