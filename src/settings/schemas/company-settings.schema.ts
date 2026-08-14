import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type CompanySettingsDocument = HydratedDocument<CompanySettings>;

export const COMPANY_SETTINGS_KEY = 'default';

@Schema({ timestamps: true, collection: 'company_settings' })
export class CompanySettings {
  @Prop({ required: true, unique: true, default: COMPANY_SETTINGS_KEY })
  key: string;

  @Prop({ required: true, trim: true })
  companyName: string;

  @Prop({ trim: true, default: '' })
  supportEmail: string;

  @Prop({ trim: true, default: '' })
  contactNumber: string;

  @Prop({ trim: true, default: '' })
  website: string;

  @Prop({ default: '' })
  address: string;

  @Prop({ trim: true, default: 'America/Los_Angeles' })
  timezone: string;

  @Prop({ trim: true, default: 'MM/DD/YYYY' })
  dateFormat: string;

  @Prop({ trim: true, default: '' })
  logoUrl: string;

  @Prop({ trim: true, default: '' })
  faviconUrl: string;
}

export const CompanySettingsSchema = SchemaFactory.createForClass(CompanySettings);
