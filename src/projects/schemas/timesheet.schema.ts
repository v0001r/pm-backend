import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { TimesheetStatus } from '../../common/enums';

export type TimesheetDocument = HydratedDocument<Timesheet>;

/**
 * Stub collection for timesheet tracking.
 * Full timesheet module will be implemented in a later phase.
 */
@Schema({ timestamps: true, collection: 'timesheets' })
export class Timesheet {
  @Prop({ type: Types.ObjectId, ref: 'Project', required: true })
  projectId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'ProjectMember', required: true })
  memberId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  employeeId: Types.ObjectId;

  @Prop({ required: true, min: 0 })
  hours: number;

  @Prop({ required: true })
  date: Date;

  @Prop({ required: true, enum: TimesheetStatus, default: TimesheetStatus.DRAFT })
  status: TimesheetStatus;

  @Prop({ default: '' })
  description: string;
}

export const TimesheetSchema = SchemaFactory.createForClass(Timesheet);

TimesheetSchema.index({ projectId: 1, employeeId: 1, status: 1 });
TimesheetSchema.index({ memberId: 1, status: 1 });
TimesheetSchema.index({ date: 1 });
