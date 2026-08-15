import { ConflictException } from '@nestjs/common';
import { ContactsRepository } from '../repositories/contacts.repository';
import { UsersRepository } from '../../users/repositories/users.repository';

export async function assertCustomerMobileAvailable(
  mobile: string | undefined,
  contactsRepository: ContactsRepository,
  usersRepository: UsersRepository,
  excludeContactId?: string,
) {
  if (!mobile?.trim()) {
    return;
  }

  const existingContact = await contactsRepository.findByMobile(mobile, excludeContactId);
  if (existingContact) {
    throw new ConflictException('Mobile number already exists.');
  }

  const existingUser = await usersRepository.findInternalByPhone(mobile);
  if (existingUser) {
    throw new ConflictException('Mobile number already exists.');
  }
}
