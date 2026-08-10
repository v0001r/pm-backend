import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  ApprovalStatus,
  ClosureType,
  TicketActivityAction,
  TicketStatus,
} from '../../common/enums';
import { generateSecureToken } from '../../common/helpers/token.helper';
import { TicketActivitiesRepository } from '../repositories/ticket-activities.repository';
import { TicketsRepository } from '../repositories/tickets.repository';
import { Ticket, TicketDocument } from '../schemas/ticket.schema';
import { SlaEngineService } from '../../sla/sla-engine.service';
import { TicketNotificationsService } from './ticket-notifications.service';

@Injectable()
export class TicketApprovalScheduler {
  private readonly logger = new Logger(TicketApprovalScheduler.name);
  private timer?: NodeJS.Timeout;

  constructor(
    @InjectModel(Ticket.name) private readonly ticketModel: Model<TicketDocument>,
    private readonly ticketsRepository: TicketsRepository,
    private readonly activitiesRepository: TicketActivitiesRepository,
    private readonly slaEngine: SlaEngineService,
    private readonly notifications: TicketNotificationsService,
  ) {}

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.processExpiredApprovals();
    }, 15 * 60 * 1000);
  }

  async processExpiredApprovals() {
    const expired = await this.ticketsRepository.findPendingApprovalsExpired(new Date());
    for (const ticket of expired) {
      await this.autoClose(ticket);
    }
  }

  private async autoClose(ticket: TicketDocument) {
    if (ticket.currentSlaCycleId) {
      await this.slaEngine.onClosed(ticket.currentSlaCycleId.toString());
    }
    await this.ticketModel.findByIdAndUpdate(ticket._id, {
      status: TicketStatus.CLOSED,
      approvalStatus: ApprovalStatus.APPROVED,
      closureType: ClosureType.AUTO_CLOSED,
      closureComment: ticket.closureComment || 'Auto-closed after 24h pending approval',
      closedAt: new Date(),
      lastActivityAt: new Date(),
    });
    await this.activitiesRepository.create({
      ticketId: ticket._id.toString(),
      actorId: ticket.createdBy?.toString() ?? ticket.clientId.toString(),
      action: TicketActivityAction.AUTO_CLOSED,
      newValue: { status: TicketStatus.CLOSED },
    });
    this.logger.log(`Auto-closed ticket ${ticket.number}`);
  }

  buildApprovalToken() {
    return generateSecureToken(24);
  }
}
