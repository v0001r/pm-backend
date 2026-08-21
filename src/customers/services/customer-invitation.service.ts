import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { getInvitationExpiryDate } from '../../auth/activation-token.util';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { AccountStatus, InvitationStatus, Role } from '../../common/enums';
import { hashPassword } from '../../common/helpers/password.helper';
import { generateSecureToken } from '../../common/helpers/token.helper';
import { MailService } from '../../mail/mail.service';
import { SequencesRepository } from '../../sequences/sequences.repository';
import { User, UserDocument } from '../../users/schemas/user.schema';
import { ContactsRepository } from '../repositories/contacts.repository';
import { InvitationsRepository } from '../repositories/invitations.repository';
import { CustomersRepository } from '../repositories/customers.repository';
import { CustomerActivitiesRepository } from '../repositories/customer-activities.repository';
import { CustomerActivityAction } from '../../common/enums';
import { resolveCustomerInvitationStatus } from '../utils/customer-invitation-status.util';

@Injectable()
export class CustomerInvitationService {
  constructor(
    private readonly customersRepository: CustomersRepository,
    private readonly contactsRepository: ContactsRepository,
    private readonly invitationsRepository: InvitationsRepository,
    private readonly activitiesRepository: CustomerActivitiesRepository,
    private readonly sequencesRepository: SequencesRepository,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  async sendInvitation(
    customerId: string,
    contactId: string,
    actor: AuthUser,
    options: { resend?: boolean } = {},
  ) {
    const customer = await this.customersRepository.findById(customerId);
    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    const contact = await this.contactsRepository.findById(contactId);
    if (!contact || contact.customerId.toString() !== customerId) {
      throw new NotFoundException('Contact not found');
    }

    if (!contact.portalAccess) {
      throw new BadRequestException('This contact does not have portal access enabled');
    }

    if (customer.status !== AccountStatus.ACTIVE) {
      throw new BadRequestException('Cannot invite contacts for an inactive customer');
    }

    const existingUser = await this.userModel
      .findOne({ email: contact.email, isDeleted: false })
      .exec();

    if (existingUser && existingUser.role !== Role.CLIENT) {
      await this.contactsRepository.updateById(contactId, {
        portalAccess: false,
        invitationStatus: InvitationStatus.NOT_SENT,
      });
      await this.customersRepository.updateById(customerId, {
        invitationStatus: InvitationStatus.NOT_SENT,
      });

      return {
        invitationId: null,
        expiresAt: null,
        email: contact.email,
        portalSkipped: true,
      };
    }

    if (existingUser && existingUser.customerId?.toString() !== customerId) {
      throw new ConflictException('This email is already linked to another customer');
    }

    const tempPassword = this.generateTemporaryPassword();
    const passwordHash = await hashPassword(tempPassword);

    let user = existingUser;
    if (!user) {
      user = await this.userModel.create({
        name: contact.name,
        firstName: contact.name.split(' ')[0],
        lastName: contact.name.split(' ').slice(1).join(' '),
        email: contact.email,
        phone: contact.mobile ?? '',
        password: passwordHash,
        role: Role.CLIENT,
        status: AccountStatus.ACTIVE,
        company: customer.companyName ?? customer.name,
        customerId: customer._id,
        contactId: contact._id,
        mustChangePassword: true,
        invitedAt: new Date(),
        invitedBy: actor.id,
        designation: contact.jobTitle ?? '',
      });
    } else {
      user.password = passwordHash;
      user.mustChangePassword = true;
      user.customerId = customer._id;
      user.contactId = contact._id;
      user.invitedAt = new Date();
      user.invitedBy = new Types.ObjectId(actor.id);
      await user.save();
    }

    await this.contactsRepository.updateById(contactId, { userId: user._id });

    const pending = await this.invitationsRepository.findPendingByContactId(contactId);

    const token = generateSecureToken(32);
    const expiresAt = getInvitationExpiryDate(this.configService);

    const invitation = await this.invitationsRepository.create({
      customerId: customer._id,
      contactId: contact._id,
      userId: user._id,
      token,
      status: InvitationStatus.PENDING,
      expiresAt,
      sentAt: new Date(),
      sentBy: new Types.ObjectId(actor.id),
    });

    if (pending) {
      await this.invitationsRepository.markSuperseded(
        pending._id.toString(),
        invitation._id.toString(),
      );
    }

    const frontendUrl = this.configService.get<string>('invitation.frontendUrl');
    const activateUrl = `${frontendUrl}/activate?token=${token}`;

    if (options.resend) {
      await this.mailService.sendInvitationResent(contact.email, {
        name: contact.name,
        companyName: customer.companyName ?? customer.name ?? '',
        activateUrl,
      });
    } else {
      await this.mailService.sendInvitation(contact.email, {
        name: contact.name,
        companyName: customer.companyName ?? customer.name ?? '',
        activateUrl,
      });
    }

    await this.customersRepository.updateById(customerId, {
      invitationStatus: options.resend ? InvitationStatus.RESENT : InvitationStatus.PENDING,
      portalEnabled: true,
    });

    await this.contactsRepository.updateById(contactId, {
      invitationStatus: options.resend ? InvitationStatus.RESENT : InvitationStatus.PENDING,
    });

    await this.activitiesRepository.create({
      customerId,
      action: options.resend
        ? CustomerActivityAction.INVITATION_RESENT
        : CustomerActivityAction.INVITATION_SENT,
      performedBy: actor.id,
      metadata: { contactId, email: contact.email },
    });

    if (process.env.NODE_ENV !== 'production') {
      console.log(`[invitation] ${contact.email} temp password: ${tempPassword}`);
      console.log(`[invitation] activate: ${activateUrl}`);
    }

    return { invitationId: invitation._id.toString(), expiresAt, email: contact.email };
  }

  async markInvitationExpired(invitationId: string, now = new Date()) {
    const invitation = await this.invitationsRepository.findById(invitationId);
    if (!invitation) {
      return;
    }

    if (invitation.status !== InvitationStatus.EXPIRED) {
      await this.invitationsRepository.markExpired(invitationId);
    }

    await this.syncDenormalizedInvitationStatus(invitation, now);
  }

  async getCustomerIdsWithSentInvitations() {
    const customerIds = await this.invitationsRepository.findDistinctCustomerIdsWithSentInvitations();
    return customerIds.map((id) => id.toString());
  }

  async syncExpiredInvitationStatuses(now = new Date()) {
    const pastExpiry = await this.invitationsRepository.findInvitationsPastExpiry(now);

    for (const invitation of pastExpiry) {
      await this.invitationsRepository.markExpired(invitation._id.toString());
    }

    const customerIds = new Set<string>([
      ...pastExpiry.map((invitation) => invitation.customerId.toString()),
      ...(await this.invitationsRepository.findDistinctCustomerIdsWithExpiredInvitations()).map((id) =>
        id.toString(),
      ),
    ]);

    for (const customerId of customerIds) {
      const latest = await this.invitationsRepository.findLatestByCustomerId(customerId);
      if (!latest) {
        continue;
      }

      const resolvedStatus = resolveCustomerInvitationStatus(latest, now);
      if (resolvedStatus === InvitationStatus.EXPIRED) {
        await this.syncDenormalizedInvitationStatus(latest, now);
      }
    }
  }

  private async syncDenormalizedInvitationStatus(
    invitation: {
      customerId: Types.ObjectId;
      contactId: Types.ObjectId;
      status: InvitationStatus;
      expiresAt: Date;
    },
    now = new Date(),
  ) {
    const status = resolveCustomerInvitationStatus(invitation, now);

    await this.customersRepository.updateById(invitation.customerId.toString(), {
      invitationStatus: status,
    });
    await this.contactsRepository.updateById(invitation.contactId.toString(), {
      invitationStatus: status,
    });
  }

  private generateTemporaryPassword() {
    return `Tmp@${Math.random().toString(36).slice(2, 10)}!`;
  }
}
