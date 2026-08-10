import { Injectable } from '@nestjs/common';
import { Types } from 'mongoose';
import { Priority, SlaCycleStatus } from '../common/enums';
import { SlaRepository } from './sla.repository';
import { TicketSlaCycleDocument } from './schemas/ticket-sla-cycle.schema';
import { normalizePriority } from '../tickets/utils/priority.util';

@Injectable()
export class SlaEngineService {
  constructor(private readonly slaRepository: SlaRepository) {}

  async resolvePolicy(priority: Priority, subscriptionType = 'Standard') {
    const normalized = normalizePriority(priority);
    return (
      (await this.slaRepository.findPolicyByPriority(normalized, subscriptionType)) ??
      (await this.slaRepository.findDefaultPolicy(normalized))
    );
  }

  async startCycle(ticketId: string, priority: Priority, subscriptionType = 'Standard') {
    const policy = await this.resolvePolicy(priority, subscriptionType);
    if (!policy) {
      return null;
    }

    const cycleNumber = (await this.slaRepository.countCycles(ticketId)) + 1;
    const now = new Date();
    const assignmentSlaDueAt = new Date(now.getTime() + policy.assignmentSlaMinutes * 60 * 1000);

    return this.slaRepository.createCycle({
      ticketId: new Types.ObjectId(ticketId),
      cycleNumber,
      slaPolicyId: policy._id,
      assignmentSlaDueAt,
      assignmentSlaStatus: SlaCycleStatus.WITHIN_SLA,
      resolutionSlaStatus: SlaCycleStatus.WITHIN_SLA,
      startedAt: now,
    });
  }

  async onAssigned(cycle: TicketSlaCycleDocument) {
    const now = new Date();
    const policy = await this.slaRepository.findCycleById(cycle._id.toString());
    const slaPolicy = policy?.slaPolicyId as { resolutionSlaMinutes?: number } | undefined;
    const resolutionMinutes = slaPolicy?.resolutionSlaMinutes ?? 480;

    return this.slaRepository.updateCycle(cycle._id.toString(), {
      assignmentSlaMetAt: now,
      assignmentSlaStatus: cycle.assignmentSlaDueAt < now ? SlaCycleStatus.BREACHED : SlaCycleStatus.MET,
      resolutionSlaDueAt: new Date(now.getTime() + resolutionMinutes * 60 * 1000),
    });
  }

  async onClosed(cycleId: string) {
    const cycle = await this.slaRepository.findCycleById(cycleId);
    if (!cycle) return null;
    const now = new Date();
    const resolutionStatus =
      cycle.resolutionSlaDueAt && cycle.resolutionSlaDueAt < now
        ? SlaCycleStatus.BREACHED
        : SlaCycleStatus.MET;

    return this.slaRepository.updateCycle(cycleId, {
      resolutionSlaMetAt: now,
      resolutionSlaStatus: resolutionStatus,
      endedAt: now,
    });
  }

  computeLiveStatus(dueAt?: Date | null, metAt?: Date | null): SlaCycleStatus {
    if (metAt) return SlaCycleStatus.MET;
    if (!dueAt) return SlaCycleStatus.WITHIN_SLA;
    const now = Date.now();
    const due = dueAt.getTime();
    if (now > due) return SlaCycleStatus.BREACHED;
    const remaining = due - now;
    const total = due - (due - remaining);
    if (remaining / Math.max(total, 1) <= 0.2) return SlaCycleStatus.NEAR_BREACH;
    return SlaCycleStatus.WITHIN_SLA;
  }
}
