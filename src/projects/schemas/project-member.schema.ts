import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { ProjectMemberStatus } from '../../common/enums';

export type ProjectMemberDocument = HydratedDocument<ProjectMember>;

@Schema({ timestamps: true, collection: 'project_members' })
export class ProjectMember {
  @Prop({ type: Types.ObjectId, ref: 'Project', required: true })
  projectId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  employeeId: Types.ObjectId;

  @Prop({ required: true, min: 0 })
  internalHours: number;

  @Prop({ default: 0, min: 0 })
  externalHours: number;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  assignedBy: Types.ObjectId;

  @Prop({ default: () => new Date() })
  assignedDate: Date;

  @Prop({ required: true, enum: ProjectMemberStatus, default: ProjectMemberStatus.ACTIVE })
  status: ProjectMemberStatus;
}

export const ProjectMemberSchema = SchemaFactory.createForClass(ProjectMember);

ProjectMemberSchema.index(
  { projectId: 1, employeeId: 1 },
  { unique: true, partialFilterExpression: { status: { $ne: ProjectMemberStatus.REMOVED } } },
);
ProjectMemberSchema.index({ projectId: 1, status: 1 });
ProjectMemberSchema.index({ employeeId: 1, status: 1 });
