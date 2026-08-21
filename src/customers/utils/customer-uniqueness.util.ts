import { ConflictException } from '@nestjs/common';
import { ContactsRepository } from '../repositories/contacts.repository';
import { assertCustomerMobileAvailable } from './mobile-uniqueness.util';

export const CUSTOMER_EMAIL_DUPLICATE_MESSAGE = 'Email ID already exists.';

export const CUSTOMER_DUPLICATE_MESSAGES = {
  companyName: 'A customer with this company name already exists',
  orgEmail: CUSTOMER_EMAIL_DUPLICATE_MESSAGE,
  contactEmail: CUSTOMER_EMAIL_DUPLICATE_MESSAGE,
} as const;

export class CustomerFieldValidationException extends ConflictException {
  constructor(fieldErrors: Record<string, string>) {
    const errors = Object.values(fieldErrors);
    super({
      message: errors[0] ?? 'Validation failed',
      fieldErrors,
      errors,
    });
  }
}

export interface CustomerCreateUniquenessReader {
  existsByCompanyName(companyName: string): Promise<{ _id?: unknown } | null>;
  existsByOrgEmail(email: string): Promise<{ _id?: unknown } | null>;
  findContactByEmail(email: string): Promise<{ _id?: unknown } | null>;
}

export async function assertCustomerCreateUniqueFields(
  fields: {
    companyName: string;
    email?: string;
    primaryContact: { email: string; mobile?: string };
  },
  reader: CustomerCreateUniquenessReader,
  contactsRepository: ContactsRepository,
) {
  if (await reader.existsByCompanyName(fields.companyName)) {
    throw new ConflictException(CUSTOMER_DUPLICATE_MESSAGES.companyName);
  }

  const orgEmail = (fields.email ?? fields.primaryContact.email).toLowerCase().trim();
  if (await reader.existsByOrgEmail(orgEmail)) {
    throw new CustomerFieldValidationException({ email: CUSTOMER_EMAIL_DUPLICATE_MESSAGE });
  }

  const existingContact = await reader.findContactByEmail(fields.primaryContact.email);
  if (existingContact) {
    throw new CustomerFieldValidationException({ contactEmail: CUSTOMER_EMAIL_DUPLICATE_MESSAGE });
  }

  await assertCustomerMobileAvailable(
    fields.primaryContact.mobile,
    contactsRepository,
    undefined,
    'contactMobile',
  );
}
