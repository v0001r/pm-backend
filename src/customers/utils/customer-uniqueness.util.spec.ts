import { Types } from 'mongoose';
import {
  assertCustomerCreateUniqueFields,
  CUSTOMER_DUPLICATE_MESSAGES,
  CUSTOMER_EMAIL_DUPLICATE_MESSAGE,
  CustomerFieldValidationException,
} from './customer-uniqueness.util';
import { CUSTOMER_MOBILE_DUPLICATE_MESSAGE } from './mobile-uniqueness.util';

describe('assertCustomerCreateUniqueFields', () => {
  const otherContactId = new Types.ObjectId().toString();

  let reader: {
    existsByCompanyName: jest.Mock;
    existsByOrgEmail: jest.Mock;
    findContactByEmail: jest.Mock;
  };

  let contactsRepository: {
    findByMobile: jest.Mock;
  };

  beforeEach(() => {
    reader = {
      existsByCompanyName: jest.fn().mockResolvedValue(null),
      existsByOrgEmail: jest.fn().mockResolvedValue(null),
      findContactByEmail: jest.fn().mockResolvedValue(null),
    };
    contactsRepository = {
      findByMobile: jest.fn().mockResolvedValue(null),
    };
  });

  it('allows customer create when email and mobile match an active user record', async () => {
    await expect(
      assertCustomerCreateUniqueFields(
        {
          companyName: 'Acme Corp',
          primaryContact: {
            email: 'shared@helpdesk.io',
            mobile: '9876543210',
          },
        },
        reader,
        contactsRepository as never,
      ),
    ).resolves.toBeUndefined();

    expect(reader.findContactByEmail).toHaveBeenCalledWith('shared@helpdesk.io');
    expect(contactsRepository.findByMobile).toHaveBeenCalledWith('9876543210', undefined);
  });

  it('allows customer create when email and mobile belonged to a deleted user', async () => {
    await expect(
      assertCustomerCreateUniqueFields(
        {
          companyName: 'Released Corp',
          primaryContact: {
            email: 'released@helpdesk.io',
            mobile: '+91 98765 43210',
          },
        },
        reader,
        contactsRepository as never,
      ),
    ).resolves.toBeUndefined();
  });

  it('blocks duplicate customer company name', async () => {
    reader.existsByCompanyName.mockResolvedValue({ _id: otherContactId });

    await expect(
      assertCustomerCreateUniqueFields(
        {
          companyName: 'Existing Corp',
          primaryContact: { email: 'new@helpdesk.io' },
        },
        reader,
        contactsRepository as never,
      ),
    ).rejects.toThrow(CUSTOMER_DUPLICATE_MESSAGES.companyName);
  });

  it('blocks duplicate customer org email', async () => {
    reader.existsByOrgEmail.mockResolvedValue({ _id: otherContactId });

    await expect(
      assertCustomerCreateUniqueFields(
        {
          companyName: 'New Corp',
          email: 'duplicate@helpdesk.io',
          primaryContact: { email: 'contact@helpdesk.io' },
        },
        reader,
        contactsRepository as never,
      ),
    ).rejects.toThrow(CUSTOMER_EMAIL_DUPLICATE_MESSAGE);
  });

  it('blocks duplicate contact email with field error message', async () => {
    reader.findContactByEmail.mockResolvedValue({ _id: otherContactId });

    await expect(
      assertCustomerCreateUniqueFields(
        {
          companyName: 'New Corp',
          primaryContact: { email: 'duplicate@helpdesk.io' },
        },
        reader,
        contactsRepository as never,
      ),
    ).rejects.toBeInstanceOf(CustomerFieldValidationException);
  });

  it('blocks duplicate contact mobile within the customer module', async () => {
    contactsRepository.findByMobile.mockResolvedValue({ _id: otherContactId });

    await expect(
      assertCustomerCreateUniqueFields(
        {
          companyName: 'New Corp',
          primaryContact: {
            email: 'new@helpdesk.io',
            mobile: '9876543210',
          },
        },
        reader,
        contactsRepository as never,
      ),
    ).rejects.toMatchObject({
      response: {
        fieldErrors: {
          contactMobile: CUSTOMER_MOBILE_DUPLICATE_MESSAGE,
        },
      },
    });
  });

  it('allows valid new customer details', async () => {
    await expect(
      assertCustomerCreateUniqueFields(
        {
          companyName: 'Fresh Corp',
          email: 'info@freshcorp.com',
          primaryContact: {
            email: 'contact@freshcorp.com',
            mobile: '9123456789',
          },
        },
        reader,
        contactsRepository as never,
      ),
    ).resolves.toBeUndefined();
  });
});
