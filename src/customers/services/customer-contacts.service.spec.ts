import { Types } from 'mongoose';
import { AccountStatus, Role } from '../../common/enums';
import { CUSTOMER_MOBILE_DUPLICATE_MESSAGE } from '../utils/mobile-uniqueness.util';
import { CustomerContactsService } from './customer-contacts.service';

jest.mock('../../users/schemas/user.schema', () => ({
  User: class User {},
}));
jest.mock('../../sequences/schemas/sequence.schema', () => ({
  Sequence: class Sequence {},
}));
jest.mock('../schemas/customer-activity.schema', () => ({
  CustomerActivity: class CustomerActivity {},
}));
jest.mock('../schemas/contact.schema', () => ({
  Contact: class Contact {},
}));
jest.mock('../schemas/customer.schema', () => ({
  Customer: class Customer {},
}));
jest.mock('../schemas/customer-invitation.schema', () => ({
  CustomerInvitation: class CustomerInvitation {},
}));

describe('CustomerContactsService mobile uniqueness', () => {
  const customerId = new Types.ObjectId().toString();
  const contactId = new Types.ObjectId().toString();
  const actor = { id: new Types.ObjectId().toString(), role: Role.ADMIN };

  let customersRepository: {
    findById: jest.Mock;
    updateById: jest.Mock;
  };
  let contactsRepository: {
    findById: jest.Mock;
    findByEmail: jest.Mock;
    findByMobile: jest.Mock;
    findPrimaryByCustomerId: jest.Mock;
    clearPrimaryForCustomer: jest.Mock;
    create: jest.Mock;
    updateById: jest.Mock;
  };
  let activitiesRepository: { create: jest.Mock };
  let sequencesRepository: { getNextContactId: jest.Mock };
  let invitationService: { sendInvitation: jest.Mock };
  let userModel: { updateOne: jest.Mock };

  let service: CustomerContactsService;

  beforeEach(() => {
    customersRepository = {
      findById: jest.fn(),
      updateById: jest.fn(),
    };
    contactsRepository = {
      findById: jest.fn(),
      findByEmail: jest.fn(),
      findByMobile: jest.fn(),
      findPrimaryByCustomerId: jest.fn(),
      clearPrimaryForCustomer: jest.fn(),
      create: jest.fn(),
      updateById: jest.fn(),
    };
    activitiesRepository = { create: jest.fn() };
    sequencesRepository = { getNextContactId: jest.fn() };
    invitationService = { sendInvitation: jest.fn() };
    userModel = { updateOne: jest.fn() };

    service = new CustomerContactsService(
      customersRepository as never,
      contactsRepository as never,
      activitiesRepository as never,
      sequencesRepository as never,
      invitationService as never,
      userModel as never,
    );
  });

  describe('create (Add Contact)', () => {
    it('rejects creating a contact when the mobile number already exists', async () => {
      customersRepository.findById.mockResolvedValue({ _id: customerId });
      contactsRepository.findByEmail.mockResolvedValue(null);
      contactsRepository.findByMobile.mockResolvedValue({ _id: new Types.ObjectId() });

      await expect(
        service.create(
          customerId,
          {
            name: 'Jane Doe',
            email: 'jane@acme.com',
            mobile: '9876543210',
          },
          actor,
        ),
      ).rejects.toMatchObject({
        response: {
          fieldErrors: {
            mobile: CUSTOMER_MOBILE_DUPLICATE_MESSAGE,
          },
        },
      });

      expect(contactsRepository.findByMobile).toHaveBeenCalledWith('9876543210', undefined);
      expect(contactsRepository.create).not.toHaveBeenCalled();
    });

    it('creates a contact when the mobile number is unique', async () => {
      customersRepository.findById.mockResolvedValue({ _id: customerId });
      contactsRepository.findByEmail.mockResolvedValue(null);
      contactsRepository.findByMobile.mockResolvedValue(null);
      contactsRepository.findPrimaryByCustomerId.mockResolvedValue(null);
      sequencesRepository.getNextContactId.mockResolvedValue('CTC-1001');
      contactsRepository.create.mockResolvedValue({
        _id: new Types.ObjectId(),
        contactId: 'CTC-1001',
        customerId: new Types.ObjectId(customerId),
        name: 'Jane Doe',
        email: 'jane@acme.com',
        mobile: '9876543210',
        isPrimary: true,
        portalAccess: false,
        status: AccountStatus.ACTIVE,
      });
      customersRepository.updateById.mockResolvedValue({});
      activitiesRepository.create.mockResolvedValue({});

      await expect(
        service.create(
          customerId,
          {
            name: 'Jane Doe',
            email: 'jane@acme.com',
            mobile: '9876543210',
          },
          actor,
        ),
      ).resolves.toMatchObject({ mobile: '9876543210' });

      expect(contactsRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ mobile: '9876543210' }),
      );
    });
  });

  describe('update (Edit Contact)', () => {
    const currentContact = {
      _id: contactId,
      customerId: new Types.ObjectId(customerId),
      name: 'Jane Doe',
      email: 'jane@acme.com',
      mobile: '9876543210',
      isPrimary: false,
    };

    it('allows editing a contact without changing its mobile number', async () => {
      contactsRepository.findById.mockResolvedValue(currentContact);
      contactsRepository.updateById.mockResolvedValue({
        ...currentContact,
        name: 'Jane Updated',
      });
      activitiesRepository.create.mockResolvedValue({});

      await expect(
        service.update(customerId, contactId, { name: 'Jane Updated', mobile: '9876543210' }, actor),
      ).resolves.toBeDefined();

      expect(contactsRepository.findByMobile).not.toHaveBeenCalled();
    });

    it('allows editing a contact when only the mobile formatting changes', async () => {
      contactsRepository.findById.mockResolvedValue(currentContact);
      contactsRepository.updateById.mockResolvedValue({
        ...currentContact,
        mobile: '98 7654 3210',
      });
      activitiesRepository.create.mockResolvedValue({});

      await expect(
        service.update(customerId, contactId, { mobile: '98 7654 3210' }, actor),
      ).resolves.toBeDefined();

      expect(contactsRepository.findByMobile).not.toHaveBeenCalled();
    });

    it('rejects editing a contact to a mobile already used by another contact', async () => {
      contactsRepository.findById.mockResolvedValue(currentContact);
      contactsRepository.findByMobile.mockResolvedValue({ _id: new Types.ObjectId() });

      await expect(
        service.update(customerId, contactId, { mobile: '9988776655' }, actor),
      ).rejects.toMatchObject({
        response: {
          fieldErrors: {
            mobile: CUSTOMER_MOBILE_DUPLICATE_MESSAGE,
          },
        },
      });

      expect(contactsRepository.findByMobile).toHaveBeenCalledWith('9988776655', contactId);
      expect(contactsRepository.updateById).not.toHaveBeenCalled();
    });

    it('excludes the current contact from mobile uniqueness detection on edit', async () => {
      contactsRepository.findById.mockResolvedValue({
        ...currentContact,
        mobile: '9012345678',
      });
      contactsRepository.findByMobile.mockResolvedValue(null);
      contactsRepository.updateById.mockResolvedValue({
        ...currentContact,
        mobile: '9876543210',
      });
      activitiesRepository.create.mockResolvedValue({});

      await expect(
        service.update(customerId, contactId, { mobile: '9876543210' }, actor),
      ).resolves.toBeDefined();

      expect(contactsRepository.findByMobile).toHaveBeenCalledWith('9876543210', contactId);
    });
  });
});