import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailService } from '../../mail/mail.service';
import { NotificationType } from '../../common/enums';
import { NotificationsService } from '../../notifications/notifications.service';

@Injectable()
export class TicketNotificationsService {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
  ) {}

  async notifyTicketCreated(params: {
    ticketNumber: string;
    title: string;
    recipientIds: string[];
    requesterEmail?: string;
  }) {
    for (const userId of params.recipientIds) {
      await this.notificationsService.create(
        userId,
        'New ticket created',
        `${params.ticketNumber}: ${params.title}`,
        NotificationType.TICKET,
      );
    }
    if (params.requesterEmail) {
      await this.mailService.send({
        to: params.requesterEmail,
        subject: `Ticket ${params.ticketNumber} created`,
        template: 'welcome',
        context: { name: params.title, companyName: 'Helpdesk PM', loginUrl: this.frontendUrl('/portal/tickets') },
      });
    }
  }

  async notifyAssigned(params: { userId: string; email: string; ticketNumber: string; title: string }) {
    await this.notificationsService.create(
      params.userId,
      'Ticket assigned to you',
      `${params.ticketNumber}: ${params.title}`,
      NotificationType.ASSIGNMENT,
    );
    await this.mailService.send({
      to: params.email,
      subject: `Assigned: ${params.ticketNumber}`,
      template: 'welcome',
      context: { name: params.title, companyName: 'Helpdesk PM', loginUrl: this.frontendUrl('/admin/tickets') },
    });
  }

  async notifyStatusChange(params: {
    recipientIds: string[];
    ticketNumber: string;
    status: string;
  }) {
    for (const userId of params.recipientIds) {
      await this.notificationsService.create(
        userId,
        'Ticket status updated',
        `${params.ticketNumber} is now ${params.status}`,
        NotificationType.STATUS,
      );
    }
  }

  async notifyPendingApproval(params: { email: string; ticketNumber: string; approveUrl: string }) {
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
