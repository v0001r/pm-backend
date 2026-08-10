import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { TicketActivityAction } from '../../common/enums';
import { TicketActivity, TicketActivityDocument } from '../schemas/ticket-activity.schema';
import { TicketEvent, TicketEventDocument } from '../schemas/ticket-event.schema';

@Injectable()
export class TicketActivitiesRepository {
  constructor(
    @InjectModel(TicketActivity.name) private readonly activityModel: Model<TicketActivityDocument>,
    @InjectModel(TicketEvent.name) private readonly eventModel: Model<TicketEventDocument>,
  ) {}

  create(data: {
    ticketId: string;
    actorId: string;
    action: TicketActivityAction;
    oldValue?: Record<string, unknown> | null;
    newValue?: Record<string, unknown> | null;
    metadata?: Record<string, unknown> | null;
  }) {
    const description = this.describeAction(data.action, data.newValue);
    void this.eventModel.create({
      ticketId: new Types.ObjectId(data.ticketId),
      actorId: new Types.ObjectId(data.actorId),
      description,
    });
    return this.activityModel.create({
      ticketId: new Types.ObjectId(data.ticketId),
      actorId: new Types.ObjectId(data.actorId),
      action: data.action,
      oldValue: data.oldValue ?? null,
      newValue: data.newValue ?? null,
      metadata: data.metadata ?? null,
    });
  }

  findByTicketId(ticketId: string) {
    return this.activityModel
      .find({ ticketId: new Types.ObjectId(ticketId) })
      .populate('actorId', 'name firstName lastName email role')
      .sort({ createdAt: -1 })
      .exec();
  }

  findEventsByTicketId(ticketId: string) {
    return this.eventModel
      .find({ ticketId: new Types.ObjectId(ticketId) })
      .populate('actorId', 'name firstName lastName email role')
      .sort({ createdAt: -1 })
      .exec();
  }

  private describeAction(action: TicketActivityAction, newValue?: Record<string, unknown> | null) {
    if (action === TicketActivityAction.STATUS_CHANGED && newValue?.status) {
      return `Status changed to ${newValue.status}`;
    }
    return action;
  }
}
