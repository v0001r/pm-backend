import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { CommentType } from '../../common/enums';

export type TicketMessageDocument = HydratedDocument<TicketMessage>;

@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'ticket_messages' })
export class TicketMessage {
  @Prop({ type: Types.ObjectId, ref: 'Ticket', required: true })
  ticketId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  authorId: Types.ObjectId;

  @Prop({ required: true })
  body: string;

  @Prop({ default: false })
  isInternal: boolean;

  @Prop({ enum: CommentType, default: CommentType.PUBLIC })
  commentType: CommentType;

  @Prop({ type: [{ type: Types.ObjectId, ref: 'User' }], default: [] })
  mentions: Types.ObjectId[];

  @Prop({ type: [{ type: Types.ObjectId, ref: 'TicketAttachment' }], default: [] })
  attachmentIds: Types.ObjectId[];

  @Prop({ default: false })
  isEdited: boolean;

  @Prop({ type: Date, default: null })
  editedAt?: Date | null;

  @Prop({
    type: [{ name: String, size: String, url: String, key: String, contentType: String }],
    default: [],
  })
  attachments: { name: string; size: string; url?: string; key?: string; contentType?: string }[];
}

export const TicketMessageSchema = SchemaFactory.createForClass(TicketMessage);

TicketMessageSchema.index({ ticketId: 1, createdAt: 1 });
TicketMessageSchema.index({ ticketId: 1, commentType: 1 });
