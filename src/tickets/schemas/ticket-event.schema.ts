import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type TicketEventDocument = HydratedDocument<TicketEvent>;

@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'ticket_events' })
export class TicketEvent {
  @Prop({ type: Types.ObjectId, ref: 'Ticket', required: true })
  ticketId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  actorId: Types.ObjectId;

  @Prop({ required: true })
  description: string;
}

export const TicketEventSchema = SchemaFactory.createForClass(TicketEvent);
