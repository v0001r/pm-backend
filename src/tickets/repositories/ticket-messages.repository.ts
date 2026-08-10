import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CommentType } from '../../common/enums';
import { TicketMessage, TicketMessageDocument } from '../schemas/ticket-message.schema';

@Injectable()
export class TicketMessagesRepository {
  constructor(
    @InjectModel(TicketMessage.name) private readonly messageModel: Model<TicketMessageDocument>,
  ) {}

  create(data: Partial<TicketMessage>) {
    return this.messageModel.create(data);
  }

  findByTicketId(ticketId: string, publicOnly = false) {
    const filter: Record<string, unknown> = { ticketId: new Types.ObjectId(ticketId) };
    if (publicOnly) {
      filter.$or = [{ isInternal: false }, { commentType: CommentType.PUBLIC }];
    }
    return this.messageModel
      .find(filter)
      .populate('authorId', 'name firstName lastName email role')
      .sort({ createdAt: 1 })
      .exec();
  }
}
