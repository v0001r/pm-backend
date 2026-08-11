import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AccountStatus, Priority } from '../common/enums';
import { SlaPolicy, SlaPolicyDocument } from './schemas/sla-policy.schema';
import { TicketSlaCycle, TicketSlaCycleDocument } from './schemas/ticket-sla-cycle.schema';

@Injectable()
export class SlaRepository {
  constructor(
    @InjectModel(SlaPolicy.name) private readonly policyModel: Model<SlaPolicyDocument>,
    @InjectModel(TicketSlaCycle.name) private readonly cycleModel: Model<TicketSlaCycleDocument>,
  ) {}

  findPolicyByPriority(priority: Priority, subscriptionType = 'Standard') {
    return this.policyModel
      .findOne({
        priority,
        subscriptionType,
        status: AccountStatus.ACTIVE,
      })
      .exec();
  }

  findDefaultPolicy(priority: Priority) {
    return this.policyModel
      .findOne({ priority, isDefault: true, status: AccountStatus.ACTIVE })
      .exec();
  }

  findAllPolicies() {
    return this.policyModel.find({ status: AccountStatus.ACTIVE }).sort({ priority: 1 }).exec();
  }

  upsertPolicy(data: Partial<SlaPolicy>) {
    const { priority, subscriptionType = 'Standard', ...fields } = data;
    return this.policyModel
      .findOneAndUpdate(
        { priority, subscriptionType },
        { $set: fields, $setOnInsert: { priority, subscriptionType } },
        { upsert: true, new: true },
      )
      .exec();
  }

  updatePolicy(id: string, data: Partial<Pick<SlaPolicy, 'assignmentSlaMinutes' | 'resolutionSlaMinutes'>>) {
    return this.policyModel.findByIdAndUpdate(id, { $set: data }, { new: true }).exec();
  }

  createCycle(data: Partial<TicketSlaCycle>) {
    return this.cycleModel.create(data);
  }

  findCycleById(id: string) {
    return this.cycleModel.findById(id).populate('slaPolicyId').exec();
  }

  findCyclesByTicketId(ticketId: string) {
    return this.cycleModel.find({ ticketId }).sort({ cycleNumber: -1 }).exec();
  }

  updateCycle(id: string, data: Partial<TicketSlaCycle>) {
    return this.cycleModel.findByIdAndUpdate(id, data, { new: true }).exec();
  }

  countCycles(ticketId: string) {
    return this.cycleModel.countDocuments({ ticketId }).exec();
  }
}
