import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { AccountStatus, CustomerActivityAction } from '../../common/enums';
import { normalizePhoneDigits } from '../../common/constants/field-limits';
import { User, UserDocument } from '../../users/schemas/user.schema';
import { UsersRepository } from '../../users/repositories/users.repository';
import { CreateContactDto, UpdateContactDto } from '../dto/contact.dto';
import { CustomerActivitiesRepository } from '../repositories/customer-activities.repository';
import { ContactsRepository } from '../repositories/contacts.repository';
import { CustomersRepository } from '../repositories/customers.repository';
import { SequencesRepository } from '../../sequences/sequences.repository';
import { CustomerInvitationService } from './customer-invitation.service';
import { serializeContact } from '../utils/contact.serializer';
import { assertCustomerMobileAvailable } from '../utils/mobile-uniqueness.util';

@Injectable()
export class CustomerContactsService {
  constructor(
    private readonly customersRepository: CustomersRepository,
    private readonly contactsRepository: ContactsRepository,
    private readonly activitiesRepository: CustomerActivitiesRepository,
    private readonly sequencesRepository: SequencesRepository,
    private readonly invitationService: CustomerInvitationService,
    private readonly usersRepository: UsersRepository,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  async list(customerId: string) {
    await this.ensureCustomer(customerId);
    const contacts = await this.contactsRepository.findByCustomerId(customerId);
    return contacts.map(serializeContact);
  }

  async findOne(customerId: string, contactId: string) {
    const contact = await this.getContactOrThrow(customerId, contactId);
    return serializeContact(contact);
  }

  async create(customerId: string, dto: CreateContactDto, actor: AuthUser) {
    await this.ensureCustomer(customerId);
    await this.assertEmailAvailable(dto.email);
    await this.assertMobileAvailable(dto.mobile);

    const isPrimary = dto.isPrimary ?? false;
    if (isPrimary) {
      await this.contactsRepository.clearPrimaryForCustomer(customerId);
    } else {
      const existingPrimary = await this.contactsRepository.findPrimaryByCustomerId(customerId);
      if (!existingPrimary) {
        dto.isPrimary = true;
      }
    }

    const contactId = await this.sequencesRepository.getNextContactId();
    const contact = await this.contactsRepository.create({
      contactId,
      customerId: new Types.ObjectId(customerId),
      name: dto.name.trim(),
      jobTitle: dto.jobTitle?.trim() ?? '',
      email: dto.email.toLowerCase().trim(),
      mobile: dto.mobile?.trim() ?? '',
      isPrimary: dto.isPrimary ?? isPrimary,
      portalAccess: dto.portalAccess ?? false,
      status: AccountStatus.ACTIVE,
      createdBy: new Types.ObjectId(actor.id),
      updatedBy: new Types.ObjectId(actor.id),
    });

    if (contact.isPrimary) {
      await this.syncPrimaryOnCustomer(customerId, contact);
    }

    if (contact.portalAccess) {
      await this.invitationService.sendInvitation(customerId, contact._id.toString(), actor);
    }

    await this.activitiesRepository.create({
      customerId,
      action: CustomerActivityAction.CONTACT_CREATED,
      performedBy: actor.id,
      metadata: { contactId: contact.contactId, email: contact.email },
    });

    return serializeContact(contact);
  }

  async update(customerId: string, contactId: string, dto: UpdateContactDto, actor: AuthUser) {
    const contact = await this.getContactOrThrow(customerId, contactId);

    if (dto.email && dto.email.toLowerCase() !== contact.email) {
      await this.assertEmailAvailable(dto.email, contactId);
    }

    if (dto.mobile !== undefined && !this.isSameMobile(dto.mobile, contact.mobile)) {
      await this.assertMobileAvailable(dto.mobile, contactId);
    }

    const updated = await this.contactsRepository.updateById(contactId, {
      ...(dto.name && { name: dto.name.trim() }),
      ...(dto.jobTitle !== undefined && { jobTitle: dto.jobTitle.trim() }),
      ...(dto.email && { email: dto.email.toLowerCase().trim() }),
      ...(dto.mobile !== undefined && { mobile: dto.mobile.trim() }),
      ...(dto.portalAccess !== undefined && { portalAccess: dto.portalAccess }),
      updatedBy: new Types.ObjectId(actor.id),
    });

    if (!updated) {
      throw new NotFoundException('Contact not found');
    }

    if (updated.isPrimary) {
      await this.syncPrimaryOnCustomer(customerId, updated);
    }

    await this.activitiesRepository.create({
      customerId,
      action: CustomerActivityAction.CONTACT_UPDATED,
      performedBy: actor.id,
      metadata: { contactId: updated.contactId },
    });

    return serializeContact(updated);
  }

  async updateStatus(
    customerId: string,
    contactId: string,
    status: AccountStatus,
    actor: AuthUser,
  ) {
    const contact = await this.getContactOrThrow(customerId, contactId);

    if (contact.isPrimary && status !== AccountStatus.ACTIVE) {
      throw new BadRequestException('The primary contact cannot be deactivated. Assign another primary contact first.');
    }

    const updated = await this.contactsRepository.updateById(contactId, {
      status,
      updatedBy: new Types.ObjectId(actor.id),
    });

    if (!updated) {
      throw new NotFoundException('Contact not found');
    }

    if (updated.userId) {
      await this.userModel.updateOne({ _id: updated.userId }, { status }).exec();
    }

    await this.activitiesRepository.create({
      customerId,
      action:
        status === AccountStatus.ACTIVE
          ? CustomerActivityAction.CONTACT_ACTIVATED
          : CustomerActivityAction.CONTACT_DEACTIVATED,
      performedBy: actor.id,
      metadata: { contactId: updated.contactId },
    });

    return serializeContact(updated);
  }

  async setPrimary(customerId: string, contactId: string, actor: AuthUser) {
    const contact = await this.getContactOrThrow(customerId, contactId);

    if (contact.status !== AccountStatus.ACTIVE) {
      throw new BadRequestException('Only active contacts can be set as primary');
    }

    await this.contactsRepository.clearPrimaryForCustomer(customerId);
    const updated = await this.contactsRepository.updateById(contactId, {
      isPrimary: true,
      updatedBy: new Types.ObjectId(actor.id),
    });

    if (!updated) {
      throw new NotFoundException('Contact not found');
    }

    await this.syncPrimaryOnCustomer(customerId, updated);

    await this.activitiesRepository.create({
      customerId,
      action: CustomerActivityAction.PRIMARY_CONTACT_CHANGED,
      performedBy: actor.id,
      metadata: { contactId: updated.contactId },
    });

    return serializeContact(updated);
  }

  async resendInvitation(customerId: string, contactId: string, actor: AuthUser) {
    return this.invitationService.sendInvitation(customerId, contactId, actor, { resend: true });
  }

  private async ensureCustomer(customerId: string) {
    const customer = await this.customersRepository.findById(customerId);
    if (!customer) {
      throw new NotFoundException('Customer not found');
    }
    return customer;
  }

  private async getContactOrThrow(customerId: string, contactId: string) {
    const contact = await this.contactsRepository.findById(contactId);
    if (!contact || contact.customerId.toString() !== customerId) {
      throw new NotFoundException('Contact not found');
    }
    return contact;
  }

  private async assertEmailAvailable(email: string, excludeContactId?: string) {
    const existing = await this.contactsRepository.findByEmail(email);
    if (existing && existing._id.toString() !== excludeContactId) {
      throw new ConflictException('A contact with this email already exists');
    }

    const user = await this.userModel.findOne({ email: email.toLowerCase().trim(), isDeleted: false }).exec();
    if (user) {
      throw new ConflictException('This email is already registered in the system');
    }
  }

  private async assertMobileAvailable(mobile: string | undefined, excludeContactId?: string) {
    await assertCustomerMobileAvailable(
      mobile,
      this.contactsRepository,
      this.usersRepository,
      excludeContactId,
    );
  }

  private isSameMobile(nextMobile: string, currentMobile: string) {
    return normalizePhoneDigits(nextMobile) === normalizePhoneDigits(currentMobile);
  }

  private async syncPrimaryOnCustomer(customerId: string, contact: { _id: unknown; name: string; email: string; mobile: string }) {
    await this.customersRepository.updateById(customerId, {
      primaryContactId: contact._id as never,
      primaryContactName: contact.name,
      primaryContactEmail: contact.email,
      primaryContactMobile: contact.mobile,
      email: contact.email,
    });
  }
}
