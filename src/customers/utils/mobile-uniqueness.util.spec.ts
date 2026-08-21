import { Types } from 'mongoose';
import {
  assertCustomerMobileAvailable,
  CUSTOMER_MOBILE_DUPLICATE_MESSAGE,
} from './mobile-uniqueness.util';

describe('assertCustomerMobileAvailable', () => {
  const otherContactId = new Types.ObjectId().toString();

  let contactsRepository: {
    findByMobile: jest.Mock;
  };

  beforeEach(() => {
    contactsRepository = {
      findByMobile: jest.fn().mockResolvedValue(null),
    };
  });

  it('allows empty mobile values', async () => {
    await expect(
      assertCustomerMobileAvailable('', contactsRepository as never),
    ).resolves.toBeUndefined();

    expect(contactsRepository.findByMobile).not.toHaveBeenCalled();
  });

  it('returns a field error for duplicate contact mobile', async () => {
    contactsRepository.findByMobile.mockResolvedValue({ _id: otherContactId });

    await expect(
      assertCustomerMobileAvailable('9876543210', contactsRepository as never),
    ).rejects.toMatchObject({
      response: {
        fieldErrors: {
          mobile: CUSTOMER_MOBILE_DUPLICATE_MESSAGE,
        },
      },
    });
  });

  it('uses the requested field key for duplicate mobile errors', async () => {
    contactsRepository.findByMobile.mockResolvedValue({ _id: otherContactId });

    await expect(
      assertCustomerMobileAvailable(
        '9876543210',
        contactsRepository as never,
        undefined,
        'contactMobile',
      ),
    ).rejects.toMatchObject({
      response: {
        fieldErrors: {
          contactMobile: CUSTOMER_MOBILE_DUPLICATE_MESSAGE,
        },
      },
    });
  });
});
