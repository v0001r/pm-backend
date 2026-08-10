import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';
import { ProjectActivityAction } from '../../common/enums';

export type ProjectActivityDocument = HydratedDocument<ProjectActivity>;

@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'project_activities' })
export class ProjectActivity {
  @Prop({ type: Types.ObjectId, ref: 'Project', required: true })
  projectId: Types.ObjectId;

  @Prop({ required: true, enum: ProjectActivityAction })
  action: ProjectActivityAction;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  performedBy: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.Mixed, default: null })
  oldValue?: Record<string, unknown> | null;

  @Prop({ type: MongooseSchema.Types.Mixed, default: null })
  newValue?: Record<string, unknown> | null;

  @Prop({ type: MongooseSchema.Types.Mixed, default: {} })
  metadata: Record<string, unknown>;
}

export const ProjectActivitySchema = SchemaFactory.createForClass(ProjectActivity);

ProjectActivitySchema.index({ projectId: 1, createdAt: -1 });
ProjectActivitySchema.index({ performedBy: 1 });
