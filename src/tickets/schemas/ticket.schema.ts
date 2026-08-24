import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import {
  ApprovalStatus,
  ClosureType,
  Priority,
  TicketStatus,
} from '../../common/enums';

export type TicketDocument = HydratedDocument<Ticket>;

@Schema({ timestamps: true, collection: 'tickets' })
export class Ticket {
  @Prop({ required: true, unique: true, trim: true })
  number: string;

  @Prop({ trim: true })
  ticketId?: string;

  @Prop({ required: true, trim: true })
  subject: string;

  @Prop({ trim: true })
  title?: string;

  @Prop({ required: true })
  description: string;

  @Prop({ type: Types.ObjectId, ref: 'Customer', default: null })
  customerId?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'Project', default: null })
  projectId?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'Milestone', default: null })
  milestoneId?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  clientId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  requesterId?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  createdBy?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'Category', required: true })
  categoryId: Types.ObjectId;

  @Prop({ required: true, enum: Priority, default: Priority.P3 })
  priority: Priority;

  @Prop({ required: true, enum: TicketStatus, default: TicketStatus.NEW })
  status: TicketStatus;

  @Prop({ type: Types.ObjectId, ref: 'Team', default: null })
  assignmentGroupId?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  assignedTo?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'SlaPolicy', default: null })
  slaPolicyId?: Types.ObjectId | null;

  @Prop({ type: Types.ObjectId, ref: 'TicketSlaCycle', default: null })
  currentSlaCycleId?: Types.ObjectId | null;

  @Prop({ type: String, default: null })
  slaStatus?: string | null;

  @Prop({ type: Number, enum: [0, 1], default: 0 })
  breachStatus: number;

  @Prop({ type: Date, default: null })
  slaResolutionFrozenAt?: Date | null;

  @Prop({ default: 0, min: 0 })
  reopenedCount: number;

  @Prop({ type: Number, default: null })
  assignmentSlaMinutes?: number | null;

  @Prop({ type: Number, default: null })
  resolutionSlaMinutes?: number | null;

  @Prop({ type: Number, enum: [0, 1], default: 0 })
  assignmentWarningSent: number;

  @Prop({ type: Number, enum: [0, 1], default: 0 })
  resolutionWarningSent: number;

  @Prop({ type: Number, enum: [0, 1], default: 0 })
  assignmentBreachSent: number;

  @Prop({ type: Number, enum: [0, 1], default: 0 })
  resolutionBreachSent: number;

  @Prop({ default: '' })
  resolutionSummary: string;

  @Prop({ default: '' })
  closureComment: string;

  @Prop({ type: String, enum: ClosureType, default: null })
  closureType?: ClosureType | null;

  @Prop({ enum: ApprovalStatus, default: ApprovalStatus.NONE })
  approvalStatus: ApprovalStatus;

  @Prop({ default: '' })
  approvalToken: string;

  @Prop({ type: Date, default: null })
  approvalExpiresAt?: Date | null;

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop({ type: Date, default: null })
  dueAt?: Date | null;

  @Prop({ type: Date, default: null })
  resolvedAt?: Date | null;

  @Prop({ type: Date, default: null })
  closedAt?: Date | null;

  @Prop({ type: Date, default: () => new Date() })
  lastActivityAt: Date;

  @Prop({ default: false })
  isDeleted: boolean;

  @Prop({ type: Date, default: null })
  deletedAt?: Date | null;
}

export const TicketSchema = SchemaFactory.createForClass(Ticket);

TicketSchema.index({ projectId: 1, status: 1, isDeleted: 1 });
TicketSchema.index({ customerId: 1, status: 1, isDeleted: 1 });
TicketSchema.index({ assignedTo: 1, status: 1 });
TicketSchema.index({ assignmentGroupId: 1 });
TicketSchema.index({ priority: 1, status: 1 });
TicketSchema.index({ requesterId: 1 });
TicketSchema.index({ createdBy: 1 });
TicketSchema.index({ createdAt: -1 });
TicketSchema.index({ lastActivityAt: -1 });
TicketSchema.index({ number: 'text', subject: 'text', title: 'text' });
