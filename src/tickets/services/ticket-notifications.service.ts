import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailService } from '../../mail/mail.service';
import { NotificationSettingsService } from '../../settings/notification-settings.service';
import { NotificationEventKey } from '../../settings/schemas/notification-settings.schema';

@Injectable()
export class TicketNotificationsService {
  constructor(
    private readonly notificationSettings: NotificationSettingsService,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
  ) {}

  async notifyTicketCreated(params: {
    ticketNumber: string;
    title: string;
    recipientIds: string[];
    requesterEmail?: string;
  }) {
    if (params.requesterEmail && (await this.notificationSettings.canSendEmail('new_ticket'))) {
      await this.mailService.send({
        to: params.requesterEmail,
        subject: `Ticket ${params.ticketNumber} created`,
        template: 'welcome',
        context: {
          name: params.title,
          companyName: 'Helpdesk PM',
          loginUrl: this.frontendUrl('/portal/tickets'),
        },
      });
    }
  }

  async notifyAssigned(params: { userId: string; email: string; ticketNumber: string; title: string }) {
    if (!(await this.notificationSettings.canSendEmail('ticket_assignment'))) return;

    await this.mailService.send({
      to: params.email,
      subject: `Assigned: ${params.ticketNumber}`,
      template: 'welcome',
      context: {
        name: params.title,
        companyName: 'Helpdesk PM',
        loginUrl: this.frontendUrl('/admin/tickets'),
      },
    });
  }

  async notifyStatusChange(params: {
    recipientIds: string[];
    ticketNumber: string;
    status: string;
    recipientEmail?: string;
  }) {
    const eventKey: NotificationEventKey =
      params.status === 'Resolved' || params.status === 'Closed'
        ? 'ticket_resolution'
        : 'status_change';

    if (!params.recipientEmail || !(await this.notificationSettings.canSendEmail(eventKey))) return;

    await this.mailService.send({
      to: params.recipientEmail,
      subject: `Ticket ${params.ticketNumber} updated`,
      template: 'welcome',
      context: {
        name: `${params.ticketNumber} is now ${params.status}`,
        companyName: 'Helpdesk PM',
        loginUrl: this.frontendUrl('/portal/tickets'),
      },
    });
  }

  async notifyTicketReply(params: { email: string; ticketNumber: string; title: string }) {
    if (!(await this.notificationSettings.canSendEmail('ticket_reply'))) return;

    await this.mailService.send({
      to: params.email,
      subject: `New reply on ${params.ticketNumber}`,
      template: 'welcome',
      context: {
        name: params.title,
        companyName: 'Helpdesk PM',
        loginUrl: this.frontendUrl('/portal/tickets'),
      },
    });
  }

  async notifySlaBreach(params: { email: string; ticketNumber: string; title: string }) {
    if (!(await this.notificationSettings.canSendEmail('sla_breach'))) return;

    await this.mailService.send({
      to: params.email,
      subject: `SLA breach: ${params.ticketNumber}`,
      template: 'welcome',
      context: {
        name: params.title,
        companyName: 'Helpdesk PM',
        loginUrl: this.frontendUrl('/admin/tickets'),
      },
    });
  }

  async notifyPendingApproval(params: { email: string; ticketNumber: string; approveUrl: string }) {
    if (!(await this.notificationSettings.canSendEmail('ticket_resolution'))) return;

    await this.mailService.send({
      to: params.email,
      subject: `Approve resolution: ${params.ticketNumber}`,
      template: 'password-reset',
      context: { name: 'Customer', resetUrl: params.approveUrl },
    });
  }

  private frontendUrl(path: string) {
    return `${this.configService.get<string>('invitation.frontendUrl')}${path}`;
  }
}
