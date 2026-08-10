import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { AccountStatus, InvitationStatus } from '../../common/enums';

export type ContactDocument = HydratedDocument<Contact>;

@Schema({ timestamps: true, collection: 'contacts' })
export class Contact {
  @Prop({ required: true, unique: true, trim: true })
  contactId: string;

  @Prop({ type: Types.ObjectId, ref: 'Customer', required: true })
  customerId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ default: '' })
  jobTitle: string;

  @Prop({ required: true, lowercase: true, trim: true })
  email: string;

  @Prop({ default: '' })
  mobile: string;

  @Prop({ default: false })
  isPrimary: boolean;

  @Prop({ default: false })
  portalAccess: boolean;

  @Prop({ required: true, enum: InvitationStatus, default: InvitationStatus.NOT_SENT })
  invitationStatus: InvitationStatus;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  userId?: Types.ObjectId | null;

  @Prop({ required: true, enum: AccountStatus, default: AccountStatus.ACTIVE })
  status: AccountStatus;

  @Prop({ default: false })
  isDeleted: boolean;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  createdBy?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  updatedBy?: Types.ObjectId | null;
}

export const ContactSchema = SchemaFactory.createForClass(Contact);

ContactSchema.index({ customerId: 1, email: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });
ContactSchema.index({ customerId: 1, isPrimary: 1 });
ContactSchema.index({ email: 1 });
ContactSchema.index({ status: 1, isDeleted: 1 });
