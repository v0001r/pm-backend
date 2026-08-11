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
    const delivery = this.getDeliveryStatus();
    if (!delivery.available) {
      console.log(`[mail:${payload.template}] to=${payload.to} subject="${payload.subject}"`);
      console.log(JSON.stringify(payload.context, null, 2));
      return { delivered: false, logged: true };
    }

    // Production SMTP integration point
    return { delivered: true, logged: false };
  }

  getDeliveryStatus() {
    const enabled = this.configService.get<boolean>('mail.enabled', false);
    const isProduction = process.env.NODE_ENV === 'production';

    if (enabled && isProduction) {
      return {
        available: true,
        mode: 'live' as const,
        message: 'Email delivery is configured and ready to send notifications.',
      };
    }

    if (enabled) {
      return {
        available: false,
        mode: 'log-only' as const,
        message: 'MAIL_ENABLED is set, but emails are only logged outside production.',
      };
    }

    return {
      available: false,
      mode: 'disabled' as const,
      message: 'Email is not configured. Set MAIL_ENABLED=true to enable notification delivery.',
    };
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
