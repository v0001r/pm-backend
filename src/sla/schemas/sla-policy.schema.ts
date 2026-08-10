import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { AccountStatus, Priority } from '../../common/enums';

export type SlaPolicyDocument = HydratedDocument<SlaPolicy>;

@Schema({ timestamps: true, collection: 'sla_policies' })
export class SlaPolicy {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, enum: Priority })
  priority: Priority;

  @Prop({ default: 'Standard' })
  subscriptionType: string;

  @Prop({ required: true, min: 1 })
  assignmentSlaMinutes: number;

  @Prop({ required: true, min: 1 })
  resolutionSlaMinutes: number;

  @Prop({ default: false })
  isDefault: boolean;

  @Prop({ required: true, enum: AccountStatus, default: AccountStatus.ACTIVE })
  status: AccountStatus;
}

export const SlaPolicySchema = SchemaFactory.createForClass(SlaPolicy);

SlaPolicySchema.index({ priority: 1, subscriptionType: 1 });
