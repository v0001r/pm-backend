import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { MailService } from '../mail/mail.service';
import { UpdateNotificationSettingsDto } from './dto/notification-settings.dto';
import {
  NOTIFICATION_SETTINGS_KEY,
  NotificationEventKey,
  NotificationEventSetting,
  NotificationSettings,
  NotificationSettingsDocument,
} from './schemas/notification-settings.schema';

const DEFAULT_EVENTS: NotificationEventSetting[] = [
  { key: 'new_ticket', label: 'New ticket', email: true },
  { key: 'ticket_reply', label: 'Ticket reply', email: true },
  { key: 'status_change', label: 'Status change', email: true },
  { key: 'ticket_assignment', label: 'Ticket assignment', email: true },
  { key: 'ticket_resolution', label: 'Ticket resolution', email: true },
  { key: 'sla_breach', label: 'SLA breach', email: false },
];

@Injectable()
export class NotificationSettingsService {
  constructor(
    @InjectModel(NotificationSettings.name)
    private readonly notificationSettingsModel: Model<NotificationSettingsDocument>,
    private readonly mailService: MailService,
  ) {}

  async getNotificationSettings() {
    const existing = await this.notificationSettingsModel.findOne({ key: NOTIFICATION_SETTINGS_KEY }).exec();
    if (!existing) {
      const created = await this.notificationSettingsModel.create({
        key: NOTIFICATION_SETTINGS_KEY,
        events: DEFAULT_EVENTS,
      });
      return this.serialize(created);
    }

    const merged = this.mergeWithDefaults(existing.events);
    if (merged.changed) {
      existing.events = merged.events;
      await existing.save();
    }

    return this.serialize(existing);
  }

  async updateNotificationSettings(dto: UpdateNotificationSettingsDto) {
    const events = this.normalizeEvents(dto.events);
    const updated = await this.notificationSettingsModel
      .findOneAndUpdate(
        { key: NOTIFICATION_SETTINGS_KEY },
        { $set: { events }, $setOnInsert: { key: NOTIFICATION_SETTINGS_KEY } },
        { upsert: true, new: true },
      )
      .exec();

    return this.serialize(updated!);
  }

  async isEmailEnabled(eventKey: NotificationEventKey) {
    const settings = await this.getNotificationSettings();
    const event = settings.events.find((item) => item.key === eventKey);
    return Boolean(event?.email);
  }

  async canSendEmail(eventKey: NotificationEventKey) {
    const delivery = this.mailService.getDeliveryStatus();
    if (!delivery.available) return false;
    return this.isEmailEnabled(eventKey);
  }

  private normalizeEvents(events: NotificationEventSetting[]) {
    const byKey = new Map(events.map((event) => [event.key, event]));
    return DEFAULT_EVENTS.map((defaults) => {
      const incoming = byKey.get(defaults.key);
      return {
        key: defaults.key,
        label: defaults.label,
        email: incoming?.email ?? defaults.email,
      };
    });
  }

  private mergeWithDefaults(events: NotificationEventSetting[]) {
    const normalized = this.normalizeEvents(events);
    const changed =
      events.length !== normalized.length ||
      normalized.some((event, index) => {
        const current = events[index];
        return !current || current.key !== event.key || current.email !== event.email;
      });

    return { events: normalized, changed };
  }

  private serialize(doc: NotificationSettingsDocument) {
    const plain = doc.toObject();
    const { updatedAt } = plain as typeof plain & { updatedAt?: Date };
    return {
      events: this.normalizeEvents(plain.events ?? []),
      emailDelivery: this.mailService.getDeliveryStatus(),
      updatedAt,
    };
  }
}
