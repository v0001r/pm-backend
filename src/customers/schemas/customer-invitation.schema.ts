import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { InvitationStatus } from '../../common/enums';

export type CustomerInvitationDocument = HydratedDocument<CustomerInvitation>;

@Schema({ timestamps: true, collection: 'customer_invitations' })
export class CustomerInvitation {
  @Prop({ type: Types.ObjectId, ref: 'Customer', required: true })
  customerId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Contact', required: true })
  contactId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ required: true, unique: true })
  token: string;

  @Prop({ required: true, enum: InvitationStatus, default: InvitationStatus.PENDING })
  status: InvitationStatus;

  @Prop({ required: true })
  expiresAt: Date;

  @Prop({ type: Date, default: null })
  sentAt?: Date | null;

  @Prop({ type: Date, default: null })
  acceptedAt?: Date | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  sentBy?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'CustomerInvitation', default: null })
  supersededBy?: Types.ObjectId | null;
}

export const CustomerInvitationSchema = SchemaFactory.createForClass(CustomerInvitation);

CustomerInvitationSchema.index({ customerId: 1, contactId: 1, status: 1 });
CustomerInvitationSchema.index({ expiresAt: 1 });
