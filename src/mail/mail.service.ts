import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type MailTemplate =
  | 'invitation'
  | 'invitation-resent'
  | 'staff-invitation'
  | 'staff-invitation-resent'
  | 'password-reset'
  | 'welcome';

export interface MailPayload {
  to: string;
  subject: string;
  template: MailTemplate;
  context: Record<string, string>;
}

@Injectable()
export class MailService {
  constructor(private readonly configService: ConfigService) {}

  async send(payload: MailPayload) {
    const enabled = this.configService.get<boolean>('mail.enabled', false);

    if (!enabled || process.env.NODE_ENV !== 'production') {
      console.log(`[mail:${payload.template}] to=${payload.to} subject="${payload.subject}"`);
      console.log(JSON.stringify(payload.context, null, 2));
      return { delivered: false, logged: true };
    }

    // Production SMTP integration point
    return { delivered: true, logged: false };
  }

  async sendInvitation(to: string, context: { name: string; companyName: string; activateUrl: string }) {
    return this.send({
      to,
      subject: `You're invited to ${context.companyName} portal`,
      template: 'invitation',
      context,
    });
  }

  async sendInvitationResent(to: string, context: { name: string; companyName: string; activateUrl: string }) {
    return this.send({
      to,
      subject: `Your portal invitation has been resent — ${context.companyName}`,
      template: 'invitation-resent',
      context,
    });
  }

  async sendWelcome(to: string, context: { name: string; companyName: string; loginUrl: string }) {
    return this.send({
      to,
      subject: `Welcome to ${context.companyName}`,
      template: 'welcome',
      context,
    });
  }

  async sendPasswordReset(to: string, context: { name: string; resetUrl: string }) {
    return this.send({
      to,
      subject: 'Reset your password',
      template: 'password-reset',
      context,
    });
  }

  async sendStaffInvitation(
    to: string,
    context: {
      name: string;
      companyName: string;
      loginUrl: string;
      activateUrl: string;
      email: string;
      temporaryPassword: string;
    },
  ) {
    return this.send({
      to,
      subject: `You're invited to ${context.companyName}`,
      template: 'staff-invitation',
      context,
    });
  }

  async sendStaffInvitationResent(
    to: string,
    context: {
      name: string;
      companyName: string;
      loginUrl: string;
      activateUrl: string;
      email: string;
      temporaryPassword: string;
    },
  ) {
    return this.send({
      to,
      subject: `Your invitation has been resent — ${context.companyName}`,
      template: 'staff-invitation-resent',
      context,
    });
  }
}
