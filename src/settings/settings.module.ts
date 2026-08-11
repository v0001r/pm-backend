import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MailModule } from '../mail/mail.module';
import { SlaModule } from '../sla/sla.module';
import { CompanySettingsService } from './company-settings.service';
import { NotificationSettingsService } from './notification-settings.service';
import { SettingsController } from './settings.controller';
import { CompanySettings, CompanySettingsSchema } from './schemas/company-settings.schema';
import {
  NotificationSettings,
  NotificationSettingsSchema,
} from './schemas/notification-settings.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: CompanySettings.name, schema: CompanySettingsSchema },
      { name: NotificationSettings.name, schema: NotificationSettingsSchema },
    ]),
    SlaModule,
    MailModule,
  ],
  controllers: [SettingsController],
  providers: [CompanySettingsService, NotificationSettingsService],
  exports: [CompanySettingsService, NotificationSettingsService],
})
export class SettingsModule {}
