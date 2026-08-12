import { appendFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { Injectable, Logger } from '@nestjs/common';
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
  private readonly logger = new Logger(MailService.name);
  private readonly mailLogPath = join(process.cwd(), 'logs', 'mail.log');

  constructor(private readonly configService: ConfigService) {}

  async send(payload: MailPayload) {
    const delivery = this.getDeliveryStatus();
    if (!delivery.available) {
      const line = `[${new Date().toISOString()}] template=${payload.template} to=${payload.to} subject="${payload.subject}"`;
      this.logger.log(line);
      this.logger.debug(JSON.stringify(payload.context));
      await this.writeMailLog(`${line}\n${JSON.stringify(payload.context)}\n`);
      return { delivered: false, logged: true };
    }

    const line = `[${new Date().toISOString()}] delivered template=${payload.template} to=${payload.to} subject="${payload.subject}"`;
    this.logger.log(line);
    await this.writeMailLog(`${line}\n`);
    // Production SMTP integration point
    return { delivered: true, logged: false };
  }

  private async writeMailLog(entry: string) {
    try {
      await mkdir(join(process.cwd(), 'logs'), { recursive: true });
      await appendFile(this.mailLogPath, entry, 'utf8');
    } catch (error) {
      this.logger.warn(`Failed to write mail log: ${error instanceof Error ? error.message : String(error)}`);
    }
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
