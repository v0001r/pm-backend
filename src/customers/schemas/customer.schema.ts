import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { AccountStatus, InvitationStatus } from '../../common/enums';

export type CustomerDocument = HydratedDocument<Customer>;

@Schema({ timestamps: true, collection: 'customers' })
export class Customer {
  @Prop({ required: true, unique: true, trim: true })
  customerId: string;

  @Prop({ required: true, trim: true })
  companyName: string;

  /** @deprecated Use companyName — kept in sync for backward compatibility */
  @Prop({ trim: true })
  name?: string;

  @Prop({ default: '' })
  address: string;

  @Prop({ default: '' })
  city: string;

  @Prop({ default: '' })
  state: string;

  @Prop({ default: '' })
  postalCode: string;

  @Prop({ default: '' })
  country: string;

  @Prop({ required: true, lowercase: true, trim: true })
  email: string;

  @Prop({ default: '' })
  phone: string;

  @Prop({ default: '' })
  website: string;

  @Prop({ default: '' })
  primaryContactName: string;

  @Prop({ default: '', lowercase: true, trim: true })
  primaryContactEmail: string;

  @Prop({ default: '' })
  primaryContactMobile: string;

  @Prop({ type: Types.ObjectId, ref: 'Contact', default: null })
  primaryContactId?: Types.ObjectId | null;

  @Prop({ required: true, enum: AccountStatus, default: AccountStatus.ACTIVE })
  status: AccountStatus;

  @Prop({ required: true, enum: InvitationStatus, default: InvitationStatus.NOT_SENT })
  invitationStatus: InvitationStatus;

  @Prop({ default: false })
  portalEnabled: boolean;

  @Prop({ default: false })
  isDeleted: boolean;

  @Prop({ type: Date, default: null })
  deletedAt?: Date | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  createdBy?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  updatedBy?: Types.ObjectId | null;
}

export const CustomerSchema = SchemaFactory.createForClass(Customer);

CustomerSchema.pre('save', function syncCompanyName() {
  if (this.companyName && !this.name) {
    this.name = this.companyName;
  } else if (this.name && !this.companyName) {
    this.companyName = this.name;
  }
});

CustomerSchema.index({ companyName: 1 });
CustomerSchema.index({ name: 1 });
CustomerSchema.index({ status: 1, isDeleted: 1 });
CustomerSchema.index({ invitationStatus: 1 });
CustomerSchema.index({ createdAt: -1 });
CustomerSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });
CustomerSchema.index({
  customerId: 'text',
  companyName: 'text',
  primaryContactName: 'text',
  primaryContactEmail: 'text',
});
