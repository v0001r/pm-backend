import { ContactsRepository } from '../repositories/contacts.repository';
import { CustomerFieldValidationException } from './customer-uniqueness.util';

export const CUSTOMER_MOBILE_DUPLICATE_MESSAGE = 'Mobile number already exists.';

export async function assertCustomerMobileAvailable(
  mobile: string | undefined,
  contactsRepository: ContactsRepository,
  excludeContactId?: string,
  fieldKey: 'mobile' | 'contactMobile' = 'mobile',
) {
  if (!mobile?.trim()) {
    return;
  }

  const existingContact = await contactsRepository.findByMobile(mobile, excludeContactId);
  if (existingContact) {
    throw new CustomerFieldValidationException({
      [fieldKey]: CUSTOMER_MOBILE_DUPLICATE_MESSAGE,
    });
  }
}
