import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AccountStatus } from '../../common/enums';
import { normalizePhoneDigits } from '../../common/constants/field-limits';
import { Contact, ContactDocument } from '../schemas/contact.schema';

@Injectable()
export class ContactsRepository {
  constructor(@InjectModel(Contact.name) private readonly contactModel: Model<ContactDocument>) {}

  create(data: Partial<Contact>) {
    return this.contactModel.create(data);
  }

  findById(id: string) {
    return this.contactModel.findOne({ _id: id, isDeleted: false }).exec();
  }

  findByCustomerId(customerId: string) {
    return this.contactModel
      .find({ customerId: new Types.ObjectId(customerId), isDeleted: false })
      .sort({ isPrimary: -1, name: 1 })
      .exec();
  }

  findByEmail(email: string) {
    return this.contactModel
      .findOne({ email: email.toLowerCase().trim(), isDeleted: false })
      .exec();
  }

  async findByMobile(mobile: string, excludeContactId?: string) {
    const normalizedMobile = this.normalizeMobileDigits(mobile);
    if (!normalizedMobile) {
      return null;
    }

    const filter: Record<string, unknown> = { isDeleted: false };
    if (excludeContactId) {
      filter._id = { $ne: new Types.ObjectId(excludeContactId) };
    }

    const contacts = await this.contactModel.find(filter).select('mobile').exec();
    return (
      contacts.find((contact) => this.normalizeMobileDigits(contact.mobile) === normalizedMobile) ??
      null
    );
  }

  findPrimaryByCustomerId(customerId: string) {
    return this.contactModel
      .findOne({
        customerId: new Types.ObjectId(customerId),
        isPrimary: true,
        isDeleted: false,
      })
      .exec();
  }

  updateById(id: string, data: Partial<Contact>) {
    return this.contactModel
      .findOneAndUpdate({ _id: id, isDeleted: false }, data, { new: true, runValidators: true })
      .exec();
  }

  softDeleteById(id: string) {
    return this.contactModel
      .findOneAndUpdate({ _id: id, isDeleted: false }, { isDeleted: true }, { new: true })
      .exec();
  }

  clearPrimaryForCustomer(customerId: string) {
    return this.contactModel
      .updateMany(
        { customerId: new Types.ObjectId(customerId), isPrimary: true, isDeleted: false },
        { isPrimary: false },
      )
      .exec();
  }

  countActiveByCustomerId(customerId: string) {
    return this.contactModel
      .countDocuments({
        customerId: new Types.ObjectId(customerId),
        isDeleted: false,
        status: AccountStatus.ACTIVE,
      })
      .exec();
  }

  private normalizeMobileDigits(mobile: string) {
    return normalizePhoneDigits(mobile);
  }
}
