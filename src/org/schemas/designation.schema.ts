import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { AccountStatus } from '../../common/enums';

export type DesignationDocument = HydratedDocument<Designation>;

@Schema({ timestamps: true, collection: 'designations' })
export class Designation {
  @Prop({ required: true, unique: true, trim: true, uppercase: true })
  code: string;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ type: Types.ObjectId, ref: 'Department', default: null })
  departmentId?: Types.ObjectId | null;

  @Prop({ default: 0 })
  level: number;

  @Prop({ required: true, enum: AccountStatus, default: AccountStatus.ACTIVE })
  status: AccountStatus;

  @Prop({ default: false })
  isDeleted: boolean;

  @Prop({ type: Date, default: null })
  deletedAt?: Date | null;
}

export const DesignationSchema = SchemaFactory.createForClass(Designation);

DesignationSchema.index({ name: 1 });
DesignationSchema.index({ departmentId: 1 });
