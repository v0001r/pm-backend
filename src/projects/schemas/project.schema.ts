import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { ProjectStatus } from '../../common/enums';

export type ProjectDocument = HydratedDocument<Project>;

@Schema({ timestamps: true, collection: 'projects' })
export class Project {
  @Prop({ required: true, unique: true, trim: true, uppercase: true })
  projectId: string;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ type: Types.ObjectId, ref: 'Customer', required: true })
  customerId: Types.ObjectId;

  @Prop({ default: '' })
  description: string;

  @Prop({ required: true })
  startDate: Date;

  @Prop({ type: Date, default: null })
  endDate?: Date | null;

  @Prop({ required: true, min: 0.01 })
  maxHours: number;

  @Prop({ default: 0, min: 0, max: 100 })
  progressPercentage: number;

  @Prop({ default: '', trim: true })
  label: string;

  @Prop({ required: true, enum: ProjectStatus, default: ProjectStatus.OPEN })
  status: ProjectStatus;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  createdBy: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  updatedBy?: Types.ObjectId | null;

  @Prop({ default: false })
  isDeleted: boolean;

  @Prop({ type: Date, default: null })
  deletedAt?: Date | null;
}

export const ProjectSchema = SchemaFactory.createForClass(Project);

ProjectSchema.index({ name: 1, customerId: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });
ProjectSchema.index({ customerId: 1, status: 1, isDeleted: 1 });
ProjectSchema.index({ status: 1 });
ProjectSchema.index({ startDate: 1 });
ProjectSchema.index({ endDate: 1 });
ProjectSchema.index({ createdAt: -1 });
ProjectSchema.index({ label: 1 });
ProjectSchema.index({ name: 'text', projectId: 'text' });
