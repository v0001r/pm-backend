import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { UpdateCompanySettingsDto } from './dto/company-settings.dto';
import {
  COMPANY_SETTINGS_KEY,
  CompanySettings,
  CompanySettingsDocument,
} from './schemas/company-settings.schema';

const DEFAULTS = {
  key: COMPANY_SETTINGS_KEY,
  companyName: 'Miraki Technologies',
  supportEmail: 'support@miraki.io',
  contactNumber: '+1 800 555 0110',
  website: 'https://miraki.io',
  address: '1200 Enterprise Blvd, Suite 400\nSan Francisco, CA 94105',
  timezone: 'America/Los_Angeles',
  dateFormat: 'MM/DD/YYYY',
  logoUrl: '',
  faviconUrl: '',
};

@Injectable()
export class CompanySettingsService {
  constructor(
    @InjectModel(CompanySettings.name)
    private readonly companySettingsModel: Model<CompanySettingsDocument>,
  ) {}

  async getCompanySettings() {
    const existing = await this.companySettingsModel.findOne({ key: COMPANY_SETTINGS_KEY }).exec();
    if (existing) {
      return this.serialize(existing);
    }

    const created = await this.companySettingsModel.create(DEFAULTS);
    return this.serialize(created);
  }

  async updateCompanySettings(dto: UpdateCompanySettingsDto) {
    const updated = await this.companySettingsModel
      .findOneAndUpdate(
        { key: COMPANY_SETTINGS_KEY },
        {
          $set: {
            companyName: dto.companyName.trim(),
            supportEmail: dto.supportEmail?.trim() ?? '',
            contactNumber: dto.contactNumber?.trim() ?? '',
            website: dto.website?.trim() ?? '',
            address: dto.address ?? '',
            timezone: dto.timezone?.trim() ?? DEFAULTS.timezone,
            dateFormat: dto.dateFormat?.trim() ?? DEFAULTS.dateFormat,
            logoUrl: dto.logoUrl?.trim() ?? '',
            faviconUrl: dto.faviconUrl?.trim() ?? '',
          },
          $setOnInsert: { key: COMPANY_SETTINGS_KEY },
        },
        { upsert: true, new: true },
      )
      .exec();

    return this.serialize(updated!);
  }

  async seedDefaults() {
    await this.companySettingsModel.updateOne({ key: COMPANY_SETTINGS_KEY }, DEFAULTS, { upsert: true });
  }

  private serialize(doc: CompanySettingsDocument) {
    const plain = doc.toObject();
    const { updatedAt } = plain as typeof plain & { updatedAt?: Date };
    return {
      companyName: plain.companyName,
      supportEmail: plain.supportEmail,
      contactNumber: plain.contactNumber,
      website: plain.website,
      address: plain.address,
      timezone: plain.timezone,
      dateFormat: plain.dateFormat,
      logoUrl: plain.logoUrl,
      faviconUrl: plain.faviconUrl,
      updatedAt,
    };
  }
}
