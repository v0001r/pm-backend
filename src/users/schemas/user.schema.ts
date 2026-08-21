import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { AccountStatus, Gender, InvitationStatus, Role } from '../../common/enums';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ type: String, trim: true, default: null })
  employeeId?: string | null;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ trim: true })
  firstName?: string;

  @Prop({ trim: true })
  lastName?: string;

  @Prop({ required: true, lowercase: true, trim: true })
  email: string;

  @Prop({ default: '' })
  phone: string;

  @Prop({ default: '' })
  address: string;

  @Prop({ type: String, enum: Gender, default: null })
  gender?: Gender | null;

  @Prop({ required: true, select: false })
  password: string;

  @Prop({ required: true, enum: Role })
  role: Role;

  @Prop({ type: Types.ObjectId, ref: 'RoleDefinition', default: null })
  roleId?: Types.ObjectId | null;

  @Prop({ required: true, enum: AccountStatus, default: AccountStatus.ACTIVE })
  status: AccountStatus;

  @Prop({ enum: InvitationStatus, default: InvitationStatus.NOT_SENT })
  invitationStatus: InvitationStatus;

  @Prop({ default: true })
  loginEnabled: boolean;

  @Prop({ default: false })
  firstLoginCompleted: boolean;

  @Prop({ default: '' })
  profileImage: string;

  @Prop({ default: '' })
  designation: string;

  @Prop({ type: Types.ObjectId, ref: 'Designation', default: null })
  designationId?: Types.ObjectId | null;

  @Prop()
  department?: string;

  @Prop({ type: Types.ObjectId, ref: 'Department', default: null })
  departmentId?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'Team', default: null })
  teamId?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  reportingManagerId?: Types.ObjectId | null;

  @Prop({ type: Date, default: null })
  dateOfJoining?: Date | null;

  @Prop()
  company?: string;

  @Prop({ type: Types.ObjectId, ref: 'Customer', default: null })
  customerId?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'Contact', default: null })
  contactId?: Types.ObjectId | null;

  @Prop({ default: false })
  mustChangePassword: boolean;

  @Prop({ type: Date, default: null })
  passwordChangedAt?: Date | null;

  @Prop({ type: Date, default: null })
  invitedAt?: Date | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  invitedBy?: Types.ObjectId | null;

  @Prop({ default: 'UTC' })
  timeZone: string;

  @Prop({ default: 200 })
  avatarHue: number;

  @Prop()
  lastLogin?: Date;

  @Prop({ default: false })
  isDeleted: boolean;

  @Prop({ type: Date, default: null })
  deletedAt?: Date | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  createdBy?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  updatedBy?: Types.ObjectId | null;
}

export const UserSchema = SchemaFactory.createForClass(User);

UserSchema.index({ role: 1, status: 1, isDeleted: 1 });
UserSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });
UserSchema.index({ customerId: 1 });
UserSchema.index({ contactId: 1 });
UserSchema.index({ employeeId: 1 }, { unique: true, partialFilterExpression: { isDeleted: false, employeeId: { $type: 'string' } } });
UserSchema.index({ departmentId: 1, status: 1, isDeleted: 1 });
UserSchema.index({ teamId: 1, status: 1, isDeleted: 1 });
UserSchema.index({ reportingManagerId: 1 });
UserSchema.index({ dateOfJoining: 1 });
UserSchema.index({ createdAt: -1 });
UserSchema.index({ name: 'text', email: 'text', employeeId: 'text' });
