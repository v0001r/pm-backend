import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  SlaBreachType,
  SlaCycleStatus,
  TicketSlaStatus,
  TicketStatus,
} from '../common/enums';
import { Ticket, TicketDocument } from '../tickets/schemas/ticket.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import { TicketSlaCycle, TicketSlaCycleDocument } from './schemas/ticket-sla-cycle.schema';
import { SlaRepository } from './sla.repository';
import { TicketNotificationsService } from '../tickets/services/ticket-notifications.service';

@Injectable()
export class SlaMonitorScheduler {
  private readonly logger = new Logger(SlaMonitorScheduler.name);
  private timer?: NodeJS.Timeout;

  constructor(
    @InjectModel(Ticket.name) private readonly ticketModel: Model<TicketDocument>,
    @InjectModel(TicketSlaCycle.name) private readonly cycleModel: Model<TicketSlaCycleDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly slaRepository: SlaRepository,
    private readonly notifications: TicketNotificationsService,
  ) {}

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.process().catch((error) => {
        this.logger.error(`SLA monitor failed: ${error instanceof Error ? error.message : error}`);
      });
    }, 5 * 60 * 1000);
    this.logger.log('SLA monitor started (every 5 minutes)');
  }

  async process() {
    const tickets = await this.ticketModel
      .find({
        isDeleted: false,
        status: {
          $nin: [TicketStatus.CANCELLED, TicketStatus.CLOSED, TicketStatus.RESOLVED],
        },
        slaStatus: {
          $nin: [
            TicketSlaStatus.CLOSED_BY_REQUESTER,
            TicketSlaStatus.RESOLVED_BY_REQUESTER,
            TicketSlaStatus.CANCELLED,
          ],
        },
        currentSlaCycleId: { $ne: null },
        slaResolutionFrozenAt: null,
      })
      .exec();

    for (const ticket of tickets) {
      await this.processTicket(ticket);
    }
  }

  private async processTicket(ticket: TicketDocument) {
    if (!ticket.currentSlaCycleId) return;
    const cycle = await this.cycleModel.findById(ticket.currentSlaCycleId).exec();
    if (!cycle || cycle.endedAt) return;

    const now = Date.now();
    await this.maybeWarnAssignment(ticket, cycle, now);
    await this.maybeWarnResolution(ticket, cycle, now);
    await this.maybeBreachAssignment(ticket, cycle, now);
    await this.maybeBreachResolution(ticket, cycle, now);
  }

  private async maybeWarnAssignment(
    ticket: TicketDocument,
    cycle: TicketSlaCycleDocument,
    nowMs: number,
  ) {
    if (ticket.assignedTo || !cycle.assignmentSlaDueAt || cycle.assignmentSlaMetAt) return;
    if (ticket.assignmentWarningSent === 1) return;
    if (!this.isPastSeventyPercent(cycle.startedAt, cycle.assignmentSlaDueAt, nowMs)) return;

    await this.ticketModel.findByIdAndUpdate(ticket._id, { $set: { assignmentWarningSent: 1 } });
    await this.notifySla(ticket, `Assignment SLA warning: ${ticket.number}`);
  }

  private async maybeWarnResolution(
    ticket: TicketDocument,
    cycle: TicketSlaCycleDocument,
    nowMs: number,
  ) {
    if (ticket.slaResolutionFrozenAt || !cycle.resolutionSlaDueAt || cycle.slaResolutionFrozenAt) {
      return;
    }
    if (ticket.resolutionWarningSent === 1) return;
    if (!this.isPastSeventyPercent(cycle.startedAt, cycle.resolutionSlaDueAt, nowMs)) return;

    await this.ticketModel.findByIdAndUpdate(ticket._id, { $set: { resolutionWarningSent: 1 } });
    await this.notifySla(ticket, `Resolution SLA warning: ${ticket.number}`);
  }

  private isPastSeventyPercent(startedAt: Date, dueAt: Date, nowMs: number) {
    const total = Math.max(dueAt.getTime() - startedAt.getTime(), 1);
    const remaining = dueAt.getTime() - nowMs;
    if (remaining <= 0) return false;
    const consumed = 1 - remaining / total;
    return consumed >= 0.7;
  }

  private async maybeBreachAssignment(
    ticket: TicketDocument,
    cycle: TicketSlaCycleDocument,
    nowMs: number,
  ) {
    if (ticket.assignedTo || !cycle.assignmentSlaDueAt || cycle.assignmentSlaMetAt) return;
    if (nowMs <= cycle.assignmentSlaDueAt.getTime()) return;

    const setFlags: Record<string, unknown> = {
      slaStatus: TicketSlaStatus.BREACHED,
      breachStatus: 1,
    };
    if (ticket.assignmentBreachSent !== 1) {
      setFlags.assignmentBreachSent = 1;
      await this.notifySla(ticket, `Assignment SLA breached: ${ticket.number}`);
    }
    await this.ticketModel.findByIdAndUpdate(ticket._id, { $set: setFlags });
    await this.slaRepository.updateCycle(cycle._id.toString(), {
      assignmentSlaStatus: SlaCycleStatus.BREACHED,
      assignmentSlaBreached: true,
    });
    await this.slaRepository.createBreachLog({
      ticketId: ticket._id,
      cycleNumber: cycle.cycleNumber,
      breachType: SlaBreachType.ASSIGNMENT,
      deadline: cycle.assignmentSlaDueAt,
      breachedAt: new Date(nowMs),
    });
  }

  private async maybeBreachResolution(
    ticket: TicketDocument,
    cycle: TicketSlaCycleDocument,
    nowMs: number,
  ) {
    if (ticket.slaResolutionFrozenAt || cycle.slaResolutionFrozenAt || !cycle.resolutionSlaDueAt) {
      return;
    }
    if (nowMs <= cycle.resolutionSlaDueAt.getTime()) return;

    const setFlags: Record<string, unknown> = {
      slaStatus: TicketSlaStatus.BREACHED,
      breachStatus: 1,
    };
    if (ticket.resolutionBreachSent !== 1) {
      setFlags.resolutionBreachSent = 1;
      await this.notifySla(ticket, `Resolution SLA breached: ${ticket.number}`);
    }
    await this.ticketModel.findByIdAndUpdate(ticket._id, { $set: setFlags });
    await this.slaRepository.updateCycle(cycle._id.toString(), {
      resolutionSlaStatus: SlaCycleStatus.BREACHED,
      resolutionSlaBreached: true,
    });
    await this.slaRepository.createBreachLog({
      ticketId: ticket._id,
      cycleNumber: cycle.cycleNumber,
      breachType: SlaBreachType.RESOLUTION,
      deadline: cycle.resolutionSlaDueAt,
      breachedAt: new Date(nowMs),
    });
  }

  private async notifySla(ticket: TicketDocument, title: string) {
    try {
      const recipientIds = [ticket.assignedTo?.toString(), ticket.createdBy?.toString()].filter(
        Boolean,
      ) as string[];

      for (const userId of [...new Set(recipientIds)]) {
        const user = await this.userModel.findById(userId).select('email').exec();
        if (user?.email) {
          await this.notifications.notifySlaBreach({
            email: user.email,
            ticketNumber: ticket.number,
            title,
          });
        }
      }
    } catch (error) {
      this.logger.warn(
        `Failed SLA notification for ${ticket.number}: ${
          error instanceof Error ? error.message : error
        }`,
      );
    }
  }
}
