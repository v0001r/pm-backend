import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { CustomerActivityAction } from '../../common/enums';

export type CustomerActivityDocument = HydratedDocument<CustomerActivity>;

@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'customer_activities' })
export class CustomerActivity {
  @Prop({ type: Types.ObjectId, ref: 'Customer', required: true })
  customerId: Types.ObjectId;

  @Prop({ required: true, enum: CustomerActivityAction })
  action: CustomerActivityAction;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  performedBy?: Types.ObjectId | null;

  @Prop({ type: Object, default: null })
  metadata?: Record<string, unknown> | null;
}

export const CustomerActivitySchema = SchemaFactory.createForClass(CustomerActivity);

CustomerActivitySchema.index({ customerId: 1, createdAt: -1 });
