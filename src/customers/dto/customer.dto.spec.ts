import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateCustomerDto } from './customer.dto';

async function validateDto(payload: Partial<CreateCustomerDto>) {
  const dto = plainToInstance(CreateCustomerDto, payload);
  return validate(dto);
}

describe('CreateCustomerDto phone validation', () => {
  const validBase = {
    companyName: 'Acme Corp',
    primaryContact: {
      name: 'Jane Doe',
      email: 'client@acme.com',
    },
  };

  it('allows empty organization and contact mobile values', async () => {
    const errors = await validateDto({
      ...validBase,
      phone: '',
      primaryContact: {
        ...validBase.primaryContact,
        mobile: '',
      },
    });

    expect(errors).toHaveLength(0);
  });

  it('accepts valid domestic and international phone numbers', async () => {
    const errors = await validateDto({
      ...validBase,
      phone: '9876543210',
      primaryContact: {
        ...validBase.primaryContact,
        mobile: '+1 (415) 555-2671',
      },
    });

    expect(errors).toHaveLength(0);
  });

  it('accepts formatted domestic numbers with parentheses', async () => {
    const errors = await validateDto({
      ...validBase,
      phone: '(415) 555-2671',
    });

    expect(errors).toHaveLength(0);
  });

  it('rejects alphabetic phone values', async () => {
    const errors = await validateDto({
      ...validBase,
      phone: 'abc',
    });

    expect(errors.some((error) => error.property === 'phone')).toBe(true);
  });

  it('accepts digit-only contact mobile values regardless of fixed length', async () => {
    const errors = await validateDto({
      ...validBase,
      primaryContact: {
        ...validBase.primaryContact,
        mobile: '12345',
      },
    });

    expect(errors).toHaveLength(0);
  });

  it('rejects contact mobile values with invalid characters', async () => {
    const errors = await validateDto({
      ...validBase,
      primaryContact: {
        ...validBase.primaryContact,
        mobile: '12#45',
      },
    });

    const contactErrors = errors.find((error) => error.property === 'primaryContact');
    expect(contactErrors?.children?.some((child) => child.property === 'mobile')).toBe(true);
  });

  it('rejects phone values with invalid characters', async () => {
    const errors = await validateDto({
      ...validBase,
      phone: '98765#4321',
    });

    expect(errors.some((error) => error.property === 'phone')).toBe(true);
  });
});
