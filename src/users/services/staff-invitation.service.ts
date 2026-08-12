import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuditService } from '../../audit/audit.service';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { AccountStatus, InvitationStatus, UserActivityAction } from '../../common/enums';
import { hashPassword } from '../../common/helpers/password.helper';
import { generateSecureToken } from '../../common/helpers/token.helper';
import { MailService } from '../../mail/mail.service';
import { StaffInvitationsRepository } from '../repositories/staff-invitations.repository';
import { UsersRepository } from '../repositories/users.repository';
import { User, UserDocument } from '../schemas/user.schema';

@Injectable()
export class StaffInvitationService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly invitationsRepository: StaffInvitationsRepository,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  async sendInvitation(
    userId: string,
    actor: AuthUser,
    options: { resend?: boolean; temporaryPassword?: string } = {},
  ) {
    const user = await this.userModel
      .findOne({ _id: userId, isDeleted: false })
      .select('+password')
      .exec();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.status !== AccountStatus.ACTIVE) {
      throw new BadRequestException('Cannot invite an inactive user');
    }

    const tempPassword = options.temporaryPassword ?? this.generateTemporaryPassword();
    user.password = await hashPassword(tempPassword);
    user.mustChangePassword = true;
    user.firstLoginCompleted = false;
    user.invitedAt = new Date();
    user.invitedBy = new Types.ObjectId(actor.id);
    user.invitationStatus = options.resend ? InvitationStatus.RESENT : InvitationStatus.PENDING;
    user.loginEnabled = true;
    await user.save();

    const pending = await this.invitationsRepository.findPendingByUserId(userId);
    const token = generateSecureToken(32);
    const expiresAt = new Date(
      Date.now() +
        this.configService.get<number>('invitation.expiresInHours', 72) * 60 * 60 * 1000,
    );

    const invitation = await this.invitationsRepository.create({
      userId: user._id,
      email: user.email,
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
    const loginUrl = `${frontendUrl}/login`;
    const activateUrl = `${frontendUrl}/activate?token=${token}`;

    const mailContext = {
      name: user.name,
      companyName: 'Helpdesk PM',
      loginUrl,
      activateUrl,
      email: user.email,
      temporaryPassword: tempPassword,
    };

    if (options.resend) {
      await this.mailService.sendStaffInvitationResent(user.email, mailContext);
    } else {
      await this.mailService.sendStaffInvitation(user.email, mailContext);
    }

    await this.auditService.log({
      userId: actor.id,
      action: options.resend ? UserActivityAction.INVITATION_RESENT : UserActivityAction.INVITATION_SENT,
      module: 'users',
      description: `${options.resend ? 'Resent' : 'Sent'} invitation to ${user.email}`,
      entityType: 'User',
      entityId: userId,
      newValue: { email: user.email, invitationStatus: user.invitationStatus },
    });

    if (process.env.NODE_ENV !== 'production') {
      console.log(`[staff-invitation] ${user.email} temp password: ${tempPassword}`);
      console.log(`[staff-invitation] login: ${loginUrl}`);
    }

    return { invitationId: invitation._id.toString(), expiresAt, email: user.email };
  }

  async markInvitationAccepted(userId: string) {
    const pending = await this.invitationsRepository.findPendingByUserId(userId);
    if (pending) {
      await this.invitationsRepository.markAccepted(pending._id.toString());
    }
    await this.usersRepository.updateById(userId, { invitationStatus: InvitationStatus.ACCEPTED });
  }

  private generateTemporaryPassword() {
    return `Tmp@${Math.random().toString(36).slice(2, 10)}!`;
  }
}
