import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type NotificationSettingsDocument = HydratedDocument<NotificationSettings>;

export const NOTIFICATION_SETTINGS_KEY = 'default';

export const NOTIFICATION_EVENT_KEYS = [
  'new_ticket',
  'ticket_reply',
  'status_change',
  'ticket_assignment',
  'ticket_resolution',
  'sla_breach',
] as const;

export type NotificationEventKey = (typeof NOTIFICATION_EVENT_KEYS)[number];

@Schema({ _id: false })
export class NotificationEventSetting {
  @Prop({ required: true })
  key: NotificationEventKey;

  @Prop({ required: true, trim: true })
  label: string;

  @Prop({ default: true })
  email: boolean;
}

export const NotificationEventSettingSchema = SchemaFactory.createForClass(NotificationEventSetting);

@Schema({ timestamps: true, collection: 'notification_settings' })
export class NotificationSettings {
  @Prop({ required: true, unique: true, default: NOTIFICATION_SETTINGS_KEY })
  key: string;

  @Prop({ type: [NotificationEventSettingSchema], default: [] })
  events: NotificationEventSetting[];
}

export const NotificationSettingsSchema = SchemaFactory.createForClass(NotificationSettings);
