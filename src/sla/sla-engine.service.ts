import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  Priority,
  SlaBreachType,
  SlaCycleStatus,
  TicketSlaStatus,
  TicketStatus,
} from '../common/enums';
import { Ticket, TicketDocument } from '../tickets/schemas/ticket.schema';
import { normalizePriority } from '../tickets/utils/priority.util';
import { normalizeTicketStatus } from '../tickets/utils/workflow.transitions';
import { SlaRepository } from './sla.repository';
import { TicketSlaCycleDocument } from './schemas/ticket-sla-cycle.schema';

const OPEN_STATUSES = new Set([
  TicketStatus.NEW,
  TicketStatus.ASSIGNED,
  TicketStatus.IN_PROGRESS,
  TicketStatus.REOPENED,
]);

@Injectable()
export class SlaEngineService {
  constructor(
    private readonly slaRepository: SlaRepository,
    @InjectModel(Ticket.name) private readonly ticketModel: Model<TicketDocument>,
  ) {}

  async resolvePolicy(priority: Priority, subscriptionType = 'Standard') {
    const normalized = normalizePriority(priority);
    return (
      (await this.slaRepository.findPolicyByPriority(normalized, subscriptionType)) ??
      (await this.slaRepository.findDefaultPolicy(normalized))
    );
  }

  /**
   * Start/reset both SLA clocks from the same baseTime.
   * Assigning later does NOT restart resolution.
   */
  async applySlaRule(
    ticket: TicketDocument,
    baseTime: Date = new Date(),
    options: { alreadyAssigned?: boolean; cycleNumber?: number } = {},
  ) {
    const policy = await this.resolvePolicy(ticket.priority);
    if (!policy) {
      await this.ticketModel.findByIdAndUpdate(ticket._id, {
        $set: {
          slaPolicyId: null,
          currentSlaCycleId: null,
          slaStatus: null,
          breachStatus: 0,
          slaResolutionFrozenAt: null,
          assignmentSlaMinutes: null,
          resolutionSlaMinutes: null,
          assignmentWarningSent: 0,
          resolutionWarningSent: 0,
          assignmentBreachSent: 0,
          resolutionBreachSent: 0,
        },
      });
      return null;
    }

    const alreadyAssigned = options.alreadyAssigned ?? Boolean(ticket.assignedTo);
    const cycleNumber =
      options.cycleNumber ?? (await this.slaRepository.countCycles(ticket._id.toString())) + 1;

    const assignmentSlaDueAt = alreadyAssigned
      ? null
      : new Date(baseTime.getTime() + policy.assignmentSlaMinutes * 60 * 1000);
    const resolutionSlaDueAt = new Date(
      baseTime.getTime() + policy.resolutionSlaMinutes * 60 * 1000,
    );

    const cycle = await this.slaRepository.createCycle({
      ticketId: ticket._id,
      cycleNumber,
      slaPolicyId: policy._id,
      assignmentSlaMinutes: policy.assignmentSlaMinutes,
      resolutionSlaMinutes: policy.resolutionSlaMinutes,
      assignmentSlaDueAt,
      assignmentSlaMetAt: alreadyAssigned ? baseTime : null,
      assignmentSlaStatus: alreadyAssigned ? SlaCycleStatus.MET : SlaCycleStatus.WITHIN_SLA,
      assignmentSlaBreached: false,
      resolutionSlaDueAt,
      resolutionSlaMetAt: null,
      resolutionSlaBreached: false,
      resolutionSlaStatus: SlaCycleStatus.WITHIN_SLA,
      slaResolutionFrozenAt: null,
      startedAt: baseTime,
      endedAt: null,
    });

    await this.ticketModel.findByIdAndUpdate(ticket._id, {
      $set: {
        slaPolicyId: policy._id,
        currentSlaCycleId: cycle._id,
        slaStatus: TicketSlaStatus.ACTIVE,
        breachStatus: 0,
        slaResolutionFrozenAt: null,
        assignmentSlaMinutes: policy.assignmentSlaMinutes,
        resolutionSlaMinutes: policy.resolutionSlaMinutes,
        assignmentWarningSent: 0,
        resolutionWarningSent: 0,
        assignmentBreachSent: 0,
        resolutionBreachSent: 0,
      },
    });

    return cycle;
  }

  /** @deprecated use applySlaRule — kept for callers during migration */
  async startCycle(ticketId: string, priority: Priority) {
    const ticket = await this.ticketModel.findById(ticketId).exec();
    if (!ticket) return null;
    ticket.priority = priority;
    return this.applySlaRule(ticket, new Date(), {
      alreadyAssigned: Boolean(ticket.assignedTo),
    });
  }

  /**
   * First assign only: complete assignment phase. Do NOT restart resolution clock.
   */
  async completeAssignmentSlaPhase(ticket: TicketDocument, now = new Date()) {
    if (!ticket.currentSlaCycleId) return null;

    const cycle = await this.slaRepository.findCycleById(ticket.currentSlaCycleId.toString());
    if (!cycle || cycle.assignmentSlaMetAt) {
      return cycle;
    }

    const dueAt = cycle.assignmentSlaDueAt;
    const breached = Boolean(dueAt && now.getTime() > dueAt.getTime());
    const updates: Partial<TicketSlaCycleDocument> = {
      assignmentSlaMetAt: now,
      assignmentSlaDueAt: null,
      assignmentSlaStatus: breached ? SlaCycleStatus.BREACHED : SlaCycleStatus.MET,
      assignmentSlaBreached: breached,
    };

    const updatedCycle = await this.slaRepository.updateCycle(cycle._id.toString(), updates);

    if (breached) {
      await this.ticketModel.findByIdAndUpdate(ticket._id, { $set: { breachStatus: 1 } });
      await this.slaRepository.createBreachLog({
        ticketId: ticket._id,
        cycleNumber: cycle.cycleNumber,
        breachType: SlaBreachType.ASSIGNMENT,
        deadline: dueAt!,
        breachedAt: now,
      });
    }

    return updatedCycle;
  }

  /** @deprecated use completeAssignmentSlaPhase */
  async onAssigned(cycle: TicketSlaCycleDocument) {
    const ticket = await this.ticketModel.findById(cycle.ticketId).exec();
    if (!ticket) return null;
    return this.completeAssignmentSlaPhase(ticket);
  }

  async freezeResolutionSla(
    ticket: TicketDocument,
    status: TicketStatus.RESOLVED | TicketStatus.CLOSED,
    now = new Date(),
  ) {
    if (!ticket.assignedTo) {
      return this.clearSlaForUnassignedClose(ticket, status, now);
    }

    const freezeTime = ticket.slaResolutionFrozenAt ?? now;
    const alreadyFrozen = Boolean(ticket.slaResolutionFrozenAt);

    let cycle: TicketSlaCycleDocument | null = null;
    if (ticket.currentSlaCycleId) {
      cycle = await this.slaRepository.findCycleById(ticket.currentSlaCycleId.toString());
    }

    const dueAt = cycle?.resolutionSlaDueAt ?? null;
    const breached = Boolean(dueAt && freezeTime.getTime() > dueAt.getTime());
    const slaStatus = breached
      ? TicketSlaStatus.BREACHED
      : status === TicketStatus.RESOLVED
        ? TicketSlaStatus.RESOLVED_WITHIN_SLA
        : TicketSlaStatus.CLOSED_WITHIN_SLA;

    const ticketUpdates: Record<string, unknown> = {
      slaStatus,
      breachStatus: breached ? 1 : ticket.breachStatus ?? 0,
    };
    if (!alreadyFrozen) {
      ticketUpdates.slaResolutionFrozenAt = freezeTime;
    }
    if (status === TicketStatus.CLOSED && cycle) {
      // Keep freeze; due may be cleared on close but freeze stays.
    }

    await this.ticketModel.findByIdAndUpdate(ticket._id, { $set: ticketUpdates });

    if (cycle) {
      const cycleUpdates: Partial<TicketSlaCycleDocument> = {
        resolutionSlaStatus: breached ? SlaCycleStatus.BREACHED : SlaCycleStatus.MET,
        resolutionSlaBreached: breached,
        resolutionSlaMetAt: cycle.resolutionSlaMetAt ?? freezeTime,
        slaResolutionFrozenAt: cycle.slaResolutionFrozenAt ?? freezeTime,
      };
      if (status === TicketStatus.CLOSED) {
        cycleUpdates.endedAt = now;
        cycleUpdates.resolutionSlaDueAt = null;
      }
      await this.slaRepository.updateCycle(cycle._id.toString(), cycleUpdates);

      if (breached && dueAt) {
        await this.slaRepository.createBreachLog({
          ticketId: ticket._id,
          cycleNumber: cycle.cycleNumber,
          breachType: SlaBreachType.RESOLUTION,
          deadline: dueAt,
          breachedAt: freezeTime,
        });
      }
    }

    return this.ticketModel.findById(ticket._id).exec();
  }

  async clearSlaForUnassignedClose(
    ticket: TicketDocument,
    status: TicketStatus.RESOLVED | TicketStatus.CLOSED,
    now = new Date(),
  ) {
    const slaStatus =
      status === TicketStatus.RESOLVED
        ? TicketSlaStatus.RESOLVED_BY_REQUESTER
        : TicketSlaStatus.CLOSED_BY_REQUESTER;

    await this.ticketModel.findByIdAndUpdate(ticket._id, {
      $set: {
        slaStatus,
        breachStatus: 0,
        slaResolutionFrozenAt: null,
      },
    });

    if (ticket.currentSlaCycleId) {
      await this.slaRepository.updateCycle(ticket.currentSlaCycleId.toString(), {
        assignmentSlaDueAt: null,
        resolutionSlaDueAt: null,
        slaResolutionFrozenAt: null,
        endedAt: now,
        resolutionSlaStatus: SlaCycleStatus.MET,
      });
    }

    return this.ticketModel.findById(ticket._id).exec();
  }

  async onCancel(ticket: TicketDocument, now = new Date()) {
    const freezeAt = ticket.slaResolutionFrozenAt ?? now;
    await this.ticketModel.findByIdAndUpdate(ticket._id, {
      $set: {
        slaStatus: TicketSlaStatus.CANCELLED,
        slaResolutionFrozenAt: freezeAt,
      },
    });

    if (ticket.currentSlaCycleId) {
      await this.slaRepository.updateCycle(ticket.currentSlaCycleId.toString(), {
        resolutionSlaDueAt: null,
        slaResolutionFrozenAt: freezeAt,
        endedAt: now,
      });
    }
  }

  /** @deprecated prefer freezeResolutionSla */
  async onClosed(cycleId: string) {
    const cycle = await this.slaRepository.findCycleById(cycleId);
    if (!cycle) return null;
    const ticket = await this.ticketModel.findById(cycle.ticketId).exec();
    if (!ticket) return null;
    return this.freezeResolutionSla(ticket, TicketStatus.CLOSED);
  }

  async onReopen(ticket: TicketDocument, now = new Date()) {
    if (ticket.currentSlaCycleId) {
      await this.slaRepository.updateCycle(ticket.currentSlaCycleId.toString(), {
        endedAt: now,
      });
    }

    const reopenedCount = (ticket.reopenedCount ?? 0) + 1;
    await this.ticketModel.findByIdAndUpdate(ticket._id, {
      $set: {
        reopenedCount,
        assignedTo: ticket.assignedTo ?? null,
        slaStatus: null,
        breachStatus: 0,
        slaResolutionFrozenAt: null,
        assignmentWarningSent: 0,
        resolutionWarningSent: 0,
        assignmentBreachSent: 0,
        resolutionBreachSent: 0,
        currentSlaCycleId: null,
      },
    });

    const refreshed = await this.ticketModel.findById(ticket._id).exec();
    if (!refreshed) return null;

    // New cycle from reopen time; assignee may still be set — assignment phase already done.
    return this.applySlaRule(refreshed, now, {
      alreadyAssigned: Boolean(refreshed.assignedTo),
    });
  }

  async onPriorityChange(ticket: TicketDocument, now = new Date()) {
    if (!OPEN_STATUSES.has(normalizeTicketStatus(ticket.status))) {
      return null;
    }

    if (ticket.currentSlaCycleId) {
      await this.slaRepository.updateCycle(ticket.currentSlaCycleId.toString(), {
        endedAt: now,
      });
    }

    await this.ticketModel.findByIdAndUpdate(ticket._id, {
      $set: {
        slaResolutionFrozenAt: null,
        breachStatus: 0,
        assignmentWarningSent: 0,
        resolutionWarningSent: 0,
        assignmentBreachSent: 0,
        resolutionBreachSent: 0,
        currentSlaCycleId: null,
      },
    });

    const refreshed = await this.ticketModel.findById(ticket._id).exec();
    if (!refreshed) return null;
    return this.applySlaRule(refreshed, now, {
      alreadyAssigned: Boolean(refreshed.assignedTo),
    });
  }

  computeLiveStatus(dueAt?: Date | null, metAt?: Date | null, startedAt?: Date | null): SlaCycleStatus {
    if (metAt) return SlaCycleStatus.MET;
    if (!dueAt) return SlaCycleStatus.WITHIN_SLA;
    const now = Date.now();
    const due = dueAt.getTime();
    if (now > due) return SlaCycleStatus.BREACHED;
    if (startedAt) {
      const total = Math.max(due - startedAt.getTime(), 1);
      const remaining = due - now;
      const consumedRatio = 1 - remaining / total;
      if (consumedRatio >= 0.7 && remaining > 0) return SlaCycleStatus.NEAR_BREACH;
    }
    return SlaCycleStatus.WITHIN_SLA;
  }

  async buildSlaSummary(ticket: TicketDocument) {
    const history = await this.slaRepository.findCyclesByTicketId(ticket._id.toString());
    if (!history.length && !ticket.slaPolicyId) {
      return null;
    }

    const currentCycle = ticket.currentSlaCycleId
      ? history.find((cycle) => cycle._id.equals(ticket.currentSlaCycleId)) ?? history[0]
      : history[0];

    if (!currentCycle) {
      return {
        cycleNumber: 0,
        assignmentSlaDueAt: null,
        assignmentSlaMetAt: null,
        assignmentSlaStatus: null,
        resolutionSlaDueAt: null,
        resolutionSlaMetAt: null,
        resolutionSlaStatus: null,
        slaStatus: ticket.slaStatus ?? null,
        breachStatus: ticket.breachStatus ?? 0,
        slaResolutionFrozenAt: ticket.slaResolutionFrozenAt?.toISOString() ?? null,
        reopenedCount: ticket.reopenedCount ?? 0,
        assignmentSlaMinutes: ticket.assignmentSlaMinutes ?? null,
        resolutionSlaMinutes: ticket.resolutionSlaMinutes ?? null,
        serverNowMs: Date.now(),
        history: [],
      };
    }

    const frozen = Boolean(ticket.slaResolutionFrozenAt ?? currentCycle.slaResolutionFrozenAt);
    const assignmentStatus = currentCycle.assignmentSlaMetAt
      ? currentCycle.assignmentSlaStatus
      : this.computeLiveStatus(
          currentCycle.assignmentSlaDueAt,
          currentCycle.assignmentSlaMetAt,
          currentCycle.startedAt,
        );
    const resolutionStatus =
      frozen || currentCycle.resolutionSlaMetAt
        ? currentCycle.resolutionSlaStatus
        : this.computeLiveStatus(
            currentCycle.resolutionSlaDueAt,
            currentCycle.resolutionSlaMetAt,
            currentCycle.startedAt,
          );

    return {
      cycleNumber: currentCycle.cycleNumber,
      assignmentSlaDueAt: currentCycle.assignmentSlaDueAt?.toISOString() ?? null,
      assignmentSlaMetAt: currentCycle.assignmentSlaMetAt?.toISOString() ?? null,
      assignmentSlaStatus: assignmentStatus,
      resolutionSlaDueAt: frozen
        ? currentCycle.resolutionSlaDueAt?.toISOString() ?? null
        : currentCycle.resolutionSlaDueAt?.toISOString() ?? null,
      resolutionSlaMetAt: currentCycle.resolutionSlaMetAt?.toISOString() ?? null,
      resolutionSlaStatus: resolutionStatus,
      slaStatus: ticket.slaStatus ?? TicketSlaStatus.ACTIVE,
      breachStatus: ticket.breachStatus ?? 0,
      slaResolutionFrozenAt:
        (ticket.slaResolutionFrozenAt ?? currentCycle.slaResolutionFrozenAt)?.toISOString() ?? null,
      reopenedCount: ticket.reopenedCount ?? 0,
      assignmentSlaMinutes:
        ticket.assignmentSlaMinutes ?? currentCycle.assignmentSlaMinutes ?? null,
      resolutionSlaMinutes:
        ticket.resolutionSlaMinutes ?? currentCycle.resolutionSlaMinutes ?? null,
      serverNowMs: Date.now(),
      history: history.map((cycle) => this.serializeHistoryCycle(cycle)),
    };
  }

  private serializeHistoryCycle(cycle: TicketSlaCycleDocument) {
    return {
      _id: cycle._id.toString(),
      cycleNumber: cycle.cycleNumber,
      startedAt: cycle.startedAt.toISOString(),
      endedAt: cycle.endedAt?.toISOString() ?? null,
      assignmentSlaDueAt: cycle.assignmentSlaDueAt?.toISOString() ?? null,
      assignmentSlaMetAt: cycle.assignmentSlaMetAt?.toISOString() ?? null,
      assignmentSlaStatus: cycle.assignmentSlaStatus,
      assignmentSlaBreached: cycle.assignmentSlaBreached,
      resolutionSlaDueAt: cycle.resolutionSlaDueAt?.toISOString() ?? null,
      resolutionSlaMetAt: cycle.resolutionSlaMetAt?.toISOString() ?? null,
      resolutionSlaStatus: cycle.resolutionSlaStatus,
      resolutionSlaBreached: cycle.resolutionSlaBreached,
      slaResolutionFrozenAt: cycle.slaResolutionFrozenAt?.toISOString() ?? null,
    };
  }
}
