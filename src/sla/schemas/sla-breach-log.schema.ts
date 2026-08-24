import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { SlaBreachType } from '../../common/enums';

export type SlaBreachLogDocument = HydratedDocument<SlaBreachLog>;

@Schema({ timestamps: true, collection: 'sla_breach_logs' })
export class SlaBreachLog {
  @Prop({ type: Types.ObjectId, ref: 'Ticket', required: true })
  ticketId: Types.ObjectId;

  @Prop({ required: true, min: 1 })
  cycleNumber: number;

  @Prop({ required: true, enum: SlaBreachType })
  breachType: SlaBreachType;

  @Prop({ required: true })
  deadline: Date;

  @Prop({ required: true, default: () => new Date() })
  breachedAt: Date;
}

export const SlaBreachLogSchema = SchemaFactory.createForClass(SlaBreachLog);

SlaBreachLogSchema.index({ ticketId: 1, cycleNumber: 1, breachType: 1 }, { unique: true });
SlaBreachLogSchema.index({ breachedAt: -1 });
