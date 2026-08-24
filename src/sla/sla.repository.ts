import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AccountStatus, Priority } from '../common/enums';
import { SlaPolicy, SlaPolicyDocument } from './schemas/sla-policy.schema';
import { TicketSlaCycle, TicketSlaCycleDocument } from './schemas/ticket-sla-cycle.schema';
import { SlaBreachLog, SlaBreachLogDocument } from './schemas/sla-breach-log.schema';

@Injectable()
export class SlaRepository {
  constructor(
    @InjectModel(SlaPolicy.name) private readonly policyModel: Model<SlaPolicyDocument>,
    @InjectModel(TicketSlaCycle.name) private readonly cycleModel: Model<TicketSlaCycleDocument>,
    @InjectModel(SlaBreachLog.name) private readonly breachLogModel: Model<SlaBreachLogDocument>,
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

  updatePolicy(
    id: string,
    data: Partial<Pick<SlaPolicy, 'assignmentSlaMinutes' | 'resolutionSlaMinutes'>>,
  ) {
    return this.policyModel.findByIdAndUpdate(id, { $set: data }, { new: true }).exec();
  }

  createCycle(data: Partial<TicketSlaCycle>) {
    return this.cycleModel.create(data);
  }

  findCycleById(id: string) {
    return this.cycleModel.findById(id).populate('slaPolicyId').exec();
  }

  findCyclesByTicketId(ticketId: string) {
    return this.cycleModel
      .find({ ticketId: new Types.ObjectId(ticketId) })
      .sort({ cycleNumber: -1 })
      .exec();
  }

  updateCycle(id: string, data: Partial<TicketSlaCycle>) {
    return this.cycleModel.findByIdAndUpdate(id, { $set: data }, { new: true }).exec();
  }

  countCycles(ticketId: string) {
    return this.cycleModel.countDocuments({ ticketId: new Types.ObjectId(ticketId) }).exec();
  }

  createBreachLog(data: Partial<SlaBreachLog>) {
    return this.breachLogModel
      .findOneAndUpdate(
        {
          ticketId: data.ticketId,
          cycleNumber: data.cycleNumber,
          breachType: data.breachType,
        },
        {
          $setOnInsert: {
            ticketId: data.ticketId,
            cycleNumber: data.cycleNumber,
            breachType: data.breachType,
            deadline: data.deadline,
            breachedAt: data.breachedAt ?? new Date(),
          },
        },
        { upsert: true, new: true },
      )
      .exec();
  }

  findActiveCyclesForMonitor() {
    return this.cycleModel
      .find({
        endedAt: null,
        $or: [
          { assignmentSlaDueAt: { $ne: null }, assignmentSlaMetAt: null },
          { resolutionSlaDueAt: { $ne: null }, slaResolutionFrozenAt: null },
        ],
      })
      .exec();
  }
}
