import { Injectable, NotFoundException } from '@nestjs/common';
import { AccountStatus, Priority } from '../common/enums';
import { SlaPolicyItemDto } from '../settings/dto/sla-settings.dto';
import { UpdateSlaPolicyDto } from './dto/update-sla-policy.dto';
import { SlaPolicyDocument } from './schemas/sla-policy.schema';
import { SlaRepository } from './sla.repository';

const DEFAULT_POLICIES: Array<{
  name: string;
  priority: Priority;
  assignmentSlaMinutes: number;
  resolutionSlaMinutes: number;
}> = [
  { name: 'P1 — Critical', priority: Priority.P1, assignmentSlaMinutes: 15, resolutionSlaMinutes: 240 },
  { name: 'P2 — High', priority: Priority.P2, assignmentSlaMinutes: 60, resolutionSlaMinutes: 720 },
  { name: 'P3 — Standard', priority: Priority.P3, assignmentSlaMinutes: 480, resolutionSlaMinutes: 1440 },
  { name: 'P4 — Low', priority: Priority.P4, assignmentSlaMinutes: 1440, resolutionSlaMinutes: 4320 },
];

@Injectable()
export class SlaSettingsService {
  constructor(private readonly slaRepository: SlaRepository) {}

  async listPolicies() {
    await this.ensureDefaults();
    const policies = await this.slaRepository.findAllPolicies();
    return policies.map((policy) => this.serialize(policy));
  }

  async updatePolicies(items: SlaPolicyItemDto[]) {
    await this.ensureDefaults();

    const updated: SlaPolicyDocument[] = [];
    for (const item of items) {
      const defaults = DEFAULT_POLICIES.find((policy) => policy.priority === item.priority);
      const doc = await this.slaRepository.upsertPolicy({
        priority: item.priority,
        subscriptionType: 'Standard',
        name: defaults?.name ?? `${item.priority} SLA`,
        assignmentSlaMinutes: item.assignmentSlaMinutes,
        resolutionSlaMinutes: item.resolutionSlaMinutes,
        isDefault: true,
        status: AccountStatus.ACTIVE,
      });
      if (doc) updated.push(doc);
    }

    return updated.map((policy) => this.serialize(policy));
  }

  async updatePolicyById(id: string, dto: UpdateSlaPolicyDto) {
    const updated = await this.slaRepository.updatePolicy(id, dto);
    if (!updated) {
      throw new NotFoundException('SLA policy not found');
    }
    return this.serialize(updated);
  }

  async ensureDefaults() {
    for (const policy of DEFAULT_POLICIES) {
      const existing = await this.slaRepository.findPolicyByPriority(policy.priority);
      if (existing) continue;

      await this.slaRepository.upsertPolicy({
        ...policy,
        subscriptionType: 'Standard',
        isDefault: true,
        status: AccountStatus.ACTIVE,
      });
    }
  }

  private serialize(doc: SlaPolicyDocument) {
    const plain = doc.toObject();
    return {
      _id: plain._id.toString(),
      name: plain.name,
      priority: plain.priority,
      subscriptionType: plain.subscriptionType,
      assignmentSlaMinutes: plain.assignmentSlaMinutes,
      resolutionSlaMinutes: plain.resolutionSlaMinutes,
      isDefault: plain.isDefault,
      status: plain.status,
    };
  }
}
