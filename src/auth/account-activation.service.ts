import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { INACTIVE_ACCOUNT_MESSAGE } from './auth-access.validator';
import {
  ACTIVATION_ERROR_CODES,
  ACTIVATION_ERROR_MESSAGES,
} from './activation.constants';
import {
  ActivationTokenException,
  assertActivationInvitationUsable,
  getInvitationExpiryHours,
  normalizeActivationToken,
} from './activation-token.util';
import { AccountStatus, CustomerActivityAction, InvitationStatus } from '../common/enums';
import { isPasswordStrong, PASSWORD_POLICY_MESSAGE } from '../common/helpers/password-policy.helper';
import { hashPassword } from '../common/helpers/password.helper';
import { InvitationsRepository } from '../customers/repositories/invitations.repository';
import { CustomerInvitationService } from '../customers/services/customer-invitation.service';
import { CustomerActivitiesRepository } from '../customers/repositories/customer-activities.repository';
import { ContactsRepository } from '../customers/repositories/contacts.repository';
import { CustomersRepository } from '../customers/repositories/customers.repository';
import { MailService } from '../mail/mail.service';
import { StaffInvitationsRepository } from '../users/repositories/staff-invitations.repository';
import { User, UserDocument } from '../users/schemas/user.schema';

type ActivationKind = 'customer' | 'staff';

interface CustomerInvitationRecord {
  _id: Types.ObjectId;
  customerId: Types.ObjectId;
  contactId: Types.ObjectId;
  userId: Types.ObjectId;
  status: InvitationStatus;
  expiresAt: Date;
}

interface StaffInvitationRecord {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  status: InvitationStatus;
  expiresAt: Date;
}

@Injectable()
export class AccountActivationService {
  constructor(
    private readonly customerInvitationsRepository: InvitationsRepository,
    private readonly customerInvitationService: CustomerInvitationService,
    private readonly staffInvitationsRepository: StaffInvitationsRepository,
    private readonly customersRepository: CustomersRepository,
    private readonly contactsRepository: ContactsRepository,
    private readonly activitiesRepository: CustomerActivitiesRepository,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  async validateToken(token: string) {
    const normalizedToken = normalizeActivationToken(token);
    if (!normalizedToken) {
      return this.invalidTokenResponse();
    }

    const resolved = await this.resolveInvitation(normalizedToken);
    if (!resolved) {
      return this.invalidTokenResponse();
    }

    try {
      assertActivationInvitationUsable(resolved.invitation);
    } catch (error) {
      if (error instanceof ActivationTokenException) {
        const body = error.getResponse() as { errorCode?: string; message?: string };
        return {
          valid: false,
          status: this.statusFromErrorCode(body.errorCode),
          errorCode: body.errorCode,
          message: body.message,
          expiresInHours: getInvitationExpiryHours(this.configService),
        };
      }
      throw error;
    }

    return {
      valid: true,
      status: 'valid' as const,
      accountType: resolved.kind,
      expiresAt: resolved.invitation.expiresAt.toISOString(),
      expiresInHours: getInvitationExpiryHours(this.configService),
      message: `This activation link is valid for ${getInvitationExpiryHours(this.configService)} hours from when it was sent.`,
    };
  }

  async activateAccount(token: string, password: string) {
    if (!isPasswordStrong(password)) {
      throw new BadRequestException({
        message: PASSWORD_POLICY_MESSAGE,
        errorCode: 'PASSWORD_POLICY_VIOLATION',
        fieldErrors: { password: PASSWORD_POLICY_MESSAGE },
        errors: [PASSWORD_POLICY_MESSAGE],
      });
    }

    const normalizedToken = normalizeActivationToken(token);
    const resolved = await this.resolveInvitation(normalizedToken);
    if (!resolved) {
      throw new ActivationTokenException(ACTIVATION_ERROR_CODES.INVALID);
    }

    assertActivationInvitationUsable(resolved.invitation, () =>
      resolved.kind === 'customer'
        ? this.customerInvitationService.markInvitationExpired(resolved.invitation._id.toString())
        : this.staffInvitationsRepository.markExpired(resolved.invitation._id.toString()),
    );

    if (resolved.kind === 'customer') {
      return this.activateCustomerAccount(resolved.invitation as CustomerInvitationRecord, password);
    }

    return this.activateStaffAccount(resolved.invitation as StaffInvitationRecord, password);
  }

  private async activateCustomerAccount(
    invitation: CustomerInvitationRecord,
    password: string,
  ) {
    const customer = await this.customersRepository.findById(invitation.customerId.toString());
    if (!customer || customer.status !== AccountStatus.ACTIVE) {
      throw new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE);
    }

    const user = await this.userModel
      .findOne({ _id: invitation.userId, isDeleted: false })
      .select('+password')
      .exec();

    if (!user) {
      throw new NotFoundException('Portal user not found');
    }

    user.password = await hashPassword(password);
    user.mustChangePassword = false;
    user.passwordChangedAt = new Date();
    user.status = AccountStatus.ACTIVE;
    user.firstLoginCompleted = true;
    user.invitationStatus = InvitationStatus.ACCEPTED;
    await user.save();

    await this.customerInvitationsRepository.markAccepted(invitation._id.toString());

    const customerId = invitation.customerId.toString();
    await this.customersRepository.updateById(customerId, {
      invitationStatus: InvitationStatus.ACCEPTED,
    });
    await this.contactsRepository.updateById(invitation.contactId.toString(), {
      invitationStatus: InvitationStatus.ACCEPTED,
    });

    await this.activitiesRepository.create({
      customerId,
      action: CustomerActivityAction.INVITATION_ACCEPTED,
      performedBy: user._id.toString(),
      metadata: { contactId: invitation.contactId.toString() },
    });

    const frontendUrl = this.configService.get<string>('invitation.frontendUrl');
    await this.mailService.sendWelcome(user.email, {
      name: user.name,
      companyName: customer.companyName ?? customer.name ?? '',
      loginUrl: `${frontendUrl}/`,
    });

    return { message: 'Account activated successfully. You can now sign in.' };
  }

  private async activateStaffAccount(invitation: StaffInvitationRecord, password: string) {
    const user = await this.userModel
      .findOne({ _id: invitation.userId, isDeleted: false })
      .select('+password')
      .exec();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.status !== AccountStatus.ACTIVE) {
      throw new ForbiddenException(INACTIVE_ACCOUNT_MESSAGE);
    }

    user.password = await hashPassword(password);
    user.mustChangePassword = false;
    user.passwordChangedAt = new Date();
    user.firstLoginCompleted = true;
    user.invitationStatus = InvitationStatus.ACCEPTED;
    await user.save();

    await this.staffInvitationsRepository.markAccepted(invitation._id.toString());

    return { message: 'Account activated successfully. You can now sign in.' };
  }

  private async resolveInvitation(token: string) {
    const [customerInvitation, staffInvitation] = await Promise.all([
      this.customerInvitationsRepository.findByToken(token),
      this.staffInvitationsRepository.findByToken(token),
    ]);

    if (customerInvitation) {
      return { kind: 'customer' as ActivationKind, invitation: customerInvitation as CustomerInvitationRecord };
    }

    if (staffInvitation) {
      return { kind: 'staff' as ActivationKind, invitation: staffInvitation as StaffInvitationRecord };
    }

    return null;
  }

  private invalidTokenResponse() {
    return {
      valid: false,
      status: 'invalid' as const,
      errorCode: ACTIVATION_ERROR_CODES.INVALID,
      message: ACTIVATION_ERROR_MESSAGES[ACTIVATION_ERROR_CODES.INVALID],
      expiresInHours: getInvitationExpiryHours(this.configService),
    };
  }

  private statusFromErrorCode(errorCode?: string) {
    switch (errorCode) {
      case ACTIVATION_ERROR_CODES.EXPIRED:
        return 'expired' as const;
      case ACTIVATION_ERROR_CODES.USED:
        return 'used' as const;
      default:
        return 'invalid' as const;
    }
  }
}
