import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type TicketAttachmentDocument = HydratedDocument<TicketAttachment>;

@Schema({ timestamps: false, collection: 'ticket_attachments' })
export class TicketAttachment {
  @Prop({ type: Types.ObjectId, ref: 'Ticket', required: true })
  ticketId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'TicketMessage', default: null })
  commentId?: Types.ObjectId | null;

  @Prop({ required: true })
  originalName: string;

  @Prop({ required: true })
  storageKey: string;

  @Prop({ default: 'local' })
  storageProvider: string;

  @Prop({ required: true })
  fileSize: number;

  @Prop({ required: true })
  contentType: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  uploadedBy: Types.ObjectId;

  @Prop({ default: () => new Date() })
  uploadedAt: Date;
}

export const TicketAttachmentSchema = SchemaFactory.createForClass(TicketAttachment);

TicketAttachmentSchema.index({ ticketId: 1 });
