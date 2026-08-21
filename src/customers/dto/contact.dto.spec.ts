import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateContactDto, UpdateContactDto } from './contact.dto';

async function validateDto<T extends object>(cls: new () => T, payload: Partial<T>) {
  const dto = plainToInstance(cls, payload);
  return validate(dto);
}

describe('CreateContactDto optional field validation', () => {
  const validBase = {
    name: 'Jane Doe',
    email: 'client@acme.com',
  };

  it('allows empty optional mobile and job title', async () => {
    const errors = await validateDto(CreateContactDto, {
      ...validBase,
      mobile: '',
      jobTitle: '',
    });

    expect(errors).toHaveLength(0);
  });

  it('accepts valid optional values', async () => {
    const errors = await validateDto(CreateContactDto, {
      ...validBase,
      mobile: '9876543210',
      jobTitle: 'Operations Manager',
    });

    expect(errors).toHaveLength(0);
  });

  it('accepts any non-empty mobile value regardless of format', async () => {
    const errors = await validateDto(CreateContactDto, {
      ...validBase,
      mobile: 'abc',
    });

    expect(errors).toHaveLength(0);
  });

  it('accepts mobile numbers that are not 10 digits', async () => {
    const errors = await validateDto(CreateContactDto, {
      ...validBase,
      mobile: '987654321',
    });

    expect(errors).toHaveLength(0);
  });

  it('accepts mobile numbers that do not start with 6, 7, 8, or 9', async () => {
    const errors = await validateDto(CreateContactDto, {
      ...validBase,
      mobile: '1234567890',
    });

    expect(errors).toHaveLength(0);
  });

  it('accepts mobile numbers up to 16 digits', async () => {
    const errors = await validateDto(CreateContactDto, {
      ...validBase,
      mobile: '1234567890123456',
    });

    expect(errors).toHaveLength(0);
  });

  it('rejects mobile numbers exceeding 16 digits', async () => {
    const errors = await validateDto(CreateContactDto, {
      ...validBase,
      mobile: '12345678901234567',
    });

    expect(errors.some((error) => error.property === 'mobile')).toBe(true);
  });

  it('rejects invalid optional job title values', async () => {
    const errors = await validateDto(CreateContactDto, {
      ...validBase,
      jobTitle: 'IT',
    });

    expect(errors.some((error) => error.property === 'jobTitle')).toBe(true);
  });

  it('rejects invalid contact names with digits', async () => {
    const errors = await validateDto(CreateContactDto, {
      ...validBase,
      name: 'Jane123',
    });

    expect(errors.some((error) => error.property === 'name')).toBe(true);
  });
});

describe('UpdateContactDto optional field validation', () => {
  it('allows clearing optional fields', async () => {
    const errors = await validateDto(UpdateContactDto, {
      mobile: '',
      jobTitle: '',
    });

    expect(errors).toHaveLength(0);
  });

  it('accepts any non-empty mobile value on edit', async () => {
    const errors = await validateDto(UpdateContactDto, {
      mobile: 'abc',
    });

    expect(errors).toHaveLength(0);
  });

  it('accepts valid optional values on edit', async () => {
    const errors = await validateDto(UpdateContactDto, {
      mobile: '9988776655',
      jobTitle: 'IT Manager',
    });

    expect(errors).toHaveLength(0);
  });
});
