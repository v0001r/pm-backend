import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { TicketActivityAction } from '../../common/enums';

export type TicketActivityDocument = HydratedDocument<TicketActivity>;

@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'ticket_activities' })
export class TicketActivity {
  @Prop({ type: Types.ObjectId, ref: 'Ticket', required: true })
  ticketId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  actorId: Types.ObjectId;

  @Prop({ required: true, enum: TicketActivityAction })
  action: TicketActivityAction;

  @Prop({ type: Object, default: null })
  oldValue?: Record<string, unknown> | null;

  @Prop({ type: Object, default: null })
  newValue?: Record<string, unknown> | null;

  @Prop({ type: Object, default: null })
  metadata?: Record<string, unknown> | null;
}

export const TicketActivitySchema = SchemaFactory.createForClass(TicketActivity);

TicketActivitySchema.index({ ticketId: 1, createdAt: -1 });
