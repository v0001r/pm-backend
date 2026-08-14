import { appendFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailtrapClient } from 'mailtrap';
import { renderMailTemplate } from './mail-templates';
import type { MailDeliveryStatus, MailPayload } from './mail.types';

export type { MailPayload, MailTemplate } from './mail.types';

@Injectable()
export class MailService implements OnModuleInit {
  private readonly logger = new Logger(MailService.name);
  private readonly mailLogPath = join(process.cwd(), 'logs', 'mail.log');
  private client: MailtrapClient | null = null;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    const delivery = this.getDeliveryStatus();
    if (delivery.available) {
      const mode = this.configService.get<boolean>('mail.sandbox', true) ? 'sandbox' : 'production';
      this.logger.log(`Mailtrap API ready (${mode} mode)`);
    }
  }

  async send(payload: MailPayload) {
    const delivery = this.getDeliveryStatus();
    const logLine = `[${new Date().toISOString()}] template=${payload.template} to=${payload.to} subject="${payload.subject}"`;

    if (!delivery.available) {
      this.logger.log(logLine);
      this.logger.debug(JSON.stringify(payload.context));
      await this.writeMailLog(`${logLine}\n${JSON.stringify(payload.context)}\n`);
      return { delivered: false, logged: true };
    }

    try {
      const { html, text } = renderMailTemplate(payload.template, payload.context);
      const fromEmail = this.configService.get<string>('mail.from') ?? 'noreply@helpdesk.local';
      const fromName = this.configService.get<string>('mail.fromName') ?? 'Helpdesk PM';

      await this.getClient().send({
        from: { email: fromEmail, name: fromName },
        to: [{ email: payload.to }],
        subject: payload.subject,
        html,
        text,
      });

      const deliveredLine = `[${new Date().toISOString()}] delivered template=${payload.template} to=${payload.to} subject="${payload.subject}"`;
      this.logger.log(deliveredLine);
      await this.writeMailLog(`${deliveredLine}\n`);
      return { delivered: true, logged: false };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to send email to ${payload.to}: ${message}`);
      await this.writeMailLog(`${logLine}\nerror=${message}\n${JSON.stringify(payload.context)}\n`);
      return { delivered: false, logged: true, error: message };
    }
  }

  private async writeMailLog(entry: string) {
    try {
      await mkdir(join(process.cwd(), 'logs'), { recursive: true });
      await appendFile(this.mailLogPath, entry, 'utf8');
    } catch (error) {
      this.logger.warn(`Failed to write mail log: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  getDeliveryStatus(): MailDeliveryStatus {
    const enabled = this.configService.get<boolean>('mail.enabled', false);

    if (!enabled) {
      return {
        available: false,
        mode: 'disabled',
        message: 'Email is not configured. Set MAIL_ENABLED=true and Mailtrap API credentials.',
      };
    }

    if (!this.isApiConfigured()) {
      const sandbox = this.configService.get<boolean>('mail.sandbox', true);
      const message = sandbox
        ? 'MAIL_ENABLED is set but MAILTRAP_API_TOKEN or MAILTRAP_INBOX_ID is missing.'
        : 'MAIL_ENABLED is set but MAILTRAP_API_TOKEN is missing.';
      return {
        available: false,
        mode: 'misconfigured',
        message,
      };
    }

    const sandbox = this.configService.get<boolean>('mail.sandbox', true);
    return {
      available: true,
      mode: 'live',
      message: sandbox
        ? 'Email delivery is active via Mailtrap API (sandbox).'
        : 'Email delivery is active via Mailtrap API (production).',
    };
  }

  private isApiConfigured() {
    const token = this.configService.get<string>('mail.apiToken');
    if (!token?.trim()) {
      return false;
    }

    const sandbox = this.configService.get<boolean>('mail.sandbox', true);
    if (sandbox) {
      const inboxId = this.configService.get<number>('mail.inboxId');
      return Boolean(inboxId && inboxId > 0);
    }

    return true;
  }

  private getClient(): MailtrapClient {
    if (!this.client) {
      const token = this.configService.getOrThrow<string>('mail.apiToken');
      const sandbox = this.configService.get<boolean>('mail.sandbox', true);
      const inboxId = this.configService.get<number>('mail.inboxId');

      this.client = new MailtrapClient({
        token,
        sandbox,
        testInboxId: sandbox && inboxId ? inboxId : undefined,
      });
    }

    return this.client;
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
