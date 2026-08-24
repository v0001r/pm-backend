import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { SlaCycleStatus } from '../../common/enums';

export type TicketSlaCycleDocument = HydratedDocument<TicketSlaCycle>;

@Schema({ timestamps: true, collection: 'ticket_sla_cycles' })
export class TicketSlaCycle {
  @Prop({ type: Types.ObjectId, ref: 'Ticket', required: true })
  ticketId: Types.ObjectId;

  @Prop({ required: true, min: 1 })
  cycleNumber: number;

  @Prop({ type: Types.ObjectId, ref: 'SlaPolicy', required: true })
  slaPolicyId: Types.ObjectId;

  @Prop({ type: Number, default: null })
  assignmentSlaMinutes?: number | null;

  @Prop({ type: Number, default: null })
  resolutionSlaMinutes?: number | null;

  @Prop({ type: Date, default: null })
  assignmentSlaDueAt?: Date | null;

  @Prop({ type: Date, default: null })
  assignmentSlaMetAt?: Date | null;

  @Prop({ default: false })
  assignmentSlaBreached: boolean;

  @Prop({ type: Date, default: null })
  resolutionSlaDueAt?: Date | null;

  @Prop({ type: Date, default: null })
  resolutionSlaMetAt?: Date | null;

  @Prop({ default: false })
  resolutionSlaBreached: boolean;

  @Prop({ type: Date, default: null })
  slaResolutionFrozenAt?: Date | null;

  @Prop({ enum: SlaCycleStatus, default: SlaCycleStatus.WITHIN_SLA })
  assignmentSlaStatus: SlaCycleStatus;

  @Prop({ enum: SlaCycleStatus, default: SlaCycleStatus.WITHIN_SLA })
  resolutionSlaStatus: SlaCycleStatus;

  @Prop({ default: () => new Date() })
  startedAt: Date;

  @Prop({ type: Date, default: null })
  endedAt?: Date | null;
}

export const TicketSlaCycleSchema = SchemaFactory.createForClass(TicketSlaCycle);

TicketSlaCycleSchema.index({ ticketId: 1, cycleNumber: 1 });
TicketSlaCycleSchema.index({ ticketId: 1, endedAt: 1 });
