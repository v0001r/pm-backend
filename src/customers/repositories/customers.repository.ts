import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  buildPaginatedResult,
  normalizePagination,
  PaginatedResult,
} from '../../common/interfaces/pagination.interface';
import { AccountStatus } from '../../common/enums';
import { CustomerQueryOptions } from '../interfaces/customer-query.interface';
import { Customer, CustomerDocument } from '../schemas/customer.schema';

@Injectable()
export class CustomersRepository {
  constructor(@InjectModel(Customer.name) private readonly customerModel: Model<CustomerDocument>) {}

  create(data: Partial<Customer>) {
    return this.customerModel.create(data);
  }

  findById(id: string) {
    return this.customerModel.findOne({ _id: id, isDeleted: false }).exec();
  }

  findByCustomerId(customerId: string) {
    return this.customerModel.findOne({ customerId, isDeleted: false }).exec();
  }

  findActiveById(id: string) {
    return this.customerModel
      .findOne({ _id: id, isDeleted: false, status: AccountStatus.ACTIVE })
      .exec();
  }

  findAllActive() {
    return this.customerModel
      .find({ isDeleted: false, status: AccountStatus.ACTIVE })
      .sort({ companyName: 1, name: 1 })
      .exec();
  }

  searchActive(search?: string, limit = 20) {
    const filter = this.buildSearchFilter(search, { activeOnly: true });
    return this.customerModel.find(filter).sort({ companyName: 1, name: 1 }).limit(limit).exec();
  }

  async findPaginated(options: CustomerQueryOptions = {}): Promise<PaginatedResult<CustomerDocument>> {
    const { page, limit, skip } = normalizePagination(options);
    const filter = this.buildListFilter(options);

    const sortField = options.sortBy ?? 'createdAt';
    const sortOrder = options.sortOrder === 'asc' ? 1 : -1;
    const sort: Record<string, 1 | -1> = { [sortField]: sortOrder };

    const [items, total] = await Promise.all([
      this.customerModel.find(filter).sort(sort).skip(skip).limit(limit).exec(),
      this.customerModel.countDocuments(filter).exec(),
    ]);

    return buildPaginatedResult(items, total, page, limit);
  }

  updateById(id: string, data: Partial<Customer>) {
    return this.customerModel
      .findOneAndUpdate({ _id: id, isDeleted: false }, data, { new: true, runValidators: true })
      .exec();
  }

  softDeleteById(id: string) {
    return this.customerModel
      .findOneAndUpdate(
        { _id: id, isDeleted: false },
        { isDeleted: true, deletedAt: new Date() },
        { new: true },
      )
      .exec();
  }

  existsActive(id: string) {
    return this.customerModel
      .exists({ _id: id, isDeleted: false, status: AccountStatus.ACTIVE })
      .exec();
  }

  existsByCompanyName(companyName: string, excludeId?: string) {
    const filter: Record<string, unknown> = {
      isDeleted: false,
      $or: [
        { companyName: { $regex: `^${this.escapeRegex(companyName.trim())}$`, $options: 'i' } },
        { name: { $regex: `^${this.escapeRegex(companyName.trim())}$`, $options: 'i' } },
      ],
    };
    if (excludeId) {
      filter._id = { $ne: new Types.ObjectId(excludeId) };
    }
    return this.customerModel.exists(filter).exec();
  }

  existsByOrgEmail(email: string, excludeId?: string) {
    const filter: Record<string, unknown> = {
      email: email.toLowerCase().trim(),
      isDeleted: false,
    };
    if (excludeId) {
      filter._id = { $ne: new Types.ObjectId(excludeId) };
    }
    return this.customerModel.exists(filter).exec();
  }

  findByIds(ids: Types.ObjectId[]) {
    if (!ids.length) return Promise.resolve([]);
    return this.customerModel
      .find({ _id: { $in: ids }, isDeleted: false })
      .select('_id customerId companyName name email status primaryContactName primaryContactEmail')
      .exec();
  }

  private buildListFilter(options: CustomerQueryOptions) {
    const filter: Record<string, unknown> = { isDeleted: false };

    if (options.status) {
      filter.status = options.status;
    } else if (!options.includeInactive) {
      // no default status filter for admin listing — show all non-deleted
    }

    if (options.invitationStatus) {
      filter.invitationStatus = options.invitationStatus;
    }

    if (options.excludeCustomerIds?.length) {
      const excluded = options.excludeCustomerIds.map((id) => new Types.ObjectId(id));
      filter._id = filter._id
        ? { $and: [filter._id, { $nin: excluded }] }
        : { $nin: excluded };
    }

    if (options.createdFrom || options.createdTo) {
      const createdAt: Record<string, Date> = {};
      if (options.createdFrom) createdAt.$gte = new Date(options.createdFrom);
      if (options.createdTo) createdAt.$lte = new Date(options.createdTo);
      filter.createdAt = createdAt;
    }

    if (options.search?.trim()) {
      const term = options.search.trim();
      filter.$or = [
        { customerId: { $regex: term, $options: 'i' } },
        { companyName: { $regex: term, $options: 'i' } },
        { name: { $regex: term, $options: 'i' } },
        { email: { $regex: term, $options: 'i' } },
        { primaryContactName: { $regex: term, $options: 'i' } },
        { primaryContactEmail: { $regex: term, $options: 'i' } },
      ];
    }

    return filter;
  }

  private buildSearchFilter(search: string | undefined, opts: { activeOnly?: boolean }) {
    const filter: Record<string, unknown> = { isDeleted: false };
    if (opts.activeOnly) {
      filter.status = AccountStatus.ACTIVE;
    }

    if (search?.trim()) {
      const term = search.trim();
      filter.$or = [
        { customerId: { $regex: term, $options: 'i' } },
        { companyName: { $regex: term, $options: 'i' } },
        { name: { $regex: term, $options: 'i' } },
        { email: { $regex: term, $options: 'i' } },
        { primaryContactName: { $regex: term, $options: 'i' } },
        { primaryContactEmail: { $regex: term, $options: 'i' } },
      ];
    }

    return filter;
  }

  private escapeRegex(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}
