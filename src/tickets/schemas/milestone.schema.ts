import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type MilestoneDocument = HydratedDocument<Milestone>;

@Schema({ timestamps: true, collection: 'milestones' })
export class Milestone {
  @Prop({ type: Types.ObjectId, ref: 'Project', required: true })
  projectId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ type: Date, default: null })
  dueDate?: Date | null;

  @Prop({ default: 'Open' })
  status: string;

  @Prop({ default: 0 })
  sortOrder: number;
}

export const MilestoneSchema = SchemaFactory.createForClass(Milestone);

MilestoneSchema.index({ projectId: 1 });
