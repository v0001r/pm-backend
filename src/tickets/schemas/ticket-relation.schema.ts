import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { TicketRelationType } from '../../common/enums';

export type TicketRelationDocument = HydratedDocument<TicketRelation>;

@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'ticket_relations' })
export class TicketRelation {
  @Prop({ type: Types.ObjectId, ref: 'Ticket', required: true })
  ticketId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Ticket', required: true })
  relatedTicketId: Types.ObjectId;

  @Prop({ required: true, enum: TicketRelationType, default: TicketRelationType.RELATED })
  relationType: TicketRelationType;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  createdBy: Types.ObjectId;
}

export const TicketRelationSchema = SchemaFactory.createForClass(TicketRelation);

TicketRelationSchema.index({ ticketId: 1 });
TicketRelationSchema.index({ ticketId: 1, relatedTicketId: 1 }, { unique: true });
