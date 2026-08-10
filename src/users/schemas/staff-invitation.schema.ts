import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { InvitationStatus } from '../../common/enums';

export type StaffInvitationDocument = HydratedDocument<StaffInvitation>;

@Schema({ timestamps: true, collection: 'staff_invitations' })
export class StaffInvitation {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ required: true, lowercase: true, trim: true })
  email: string;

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

  @Prop({ type: Types.ObjectId, ref: 'StaffInvitation', default: null })
  supersededBy?: Types.ObjectId | null;
}

export const StaffInvitationSchema = SchemaFactory.createForClass(StaffInvitation);

StaffInvitationSchema.index({ userId: 1, status: 1 });
StaffInvitationSchema.index({ expiresAt: 1 });
