import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  buildPaginatedResult,
  normalizePagination,
  PaginatedResult,
} from '../../common/interfaces/pagination.interface';
import { AccountStatus, InvitationStatus, Role } from '../../common/enums';
import { normalizePhoneDigits } from '../../common/constants/field-limits';
import { normalizeComparablePhone } from '../utils/internal-user-uniqueness.util';
import { Contact, ContactDocument } from '../../customers/schemas/contact.schema';
import { UserQueryOptions } from '../interfaces/user-query.interface';
import { User, UserDocument } from '../schemas/user.schema';

const INTERNAL_ROLES = [Role.ADMIN, Role.STAFF];

@Injectable()
export class UsersRepository {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Contact.name) private readonly contactModel: Model<ContactDocument>,
  ) {}

  create(data: Partial<User>) {
    return this.userModel.create(data);
  }

  findById(id: string) {
    return this.userModel.findOne({ _id: id, isDeleted: false }).exec();
  }

  findInternalById(id: string) {
    return this.userModel
      .findOne({ _id: id, isDeleted: false, role: { $in: INTERNAL_ROLES } })
      .exec();
  }

  findByEmail(email: string) {
    return this.userModel
      .findOne({ email: email.toLowerCase().trim(), isDeleted: false })
      .exec();
  }

  findAllInternal() {
    return this.userModel
      .find({ isDeleted: false, role: { $in: INTERNAL_ROLES } })
      .sort({ name: 1 })
      .exec();
  }

  async findPaginatedInternal(options: UserQueryOptions = {}): Promise<PaginatedResult<UserDocument>> {
    const { page, limit, skip } = normalizePagination(options);
    const filter = this.buildListFilter(options);
    const sortField = options.sortBy ?? 'createdAt';
    const sortOrder = options.sortOrder === 'asc' ? 1 : -1;
    const sort: Record<string, 1 | -1> = { [sortField]: sortOrder };

    const [items, total] = await Promise.all([
      this.userModel.find(filter).sort(sort).skip(skip).limit(limit).exec(),
      this.userModel.countDocuments(filter).exec(),
    ]);

    return buildPaginatedResult(items, total, page, limit);
  }

  updateById(id: string, data: Partial<User>) {
    return this.userModel
      .findOneAndUpdate({ _id: id, isDeleted: false }, data, { new: true, runValidators: true })
      .exec();
  }

  softDeleteById(id: string) {
    return this.userModel
      .findOneAndUpdate(
        { _id: id, isDeleted: false },
        { isDeleted: true, deletedAt: new Date() },
        { new: true },
      )
      .exec();
  }

  existsByEmail(email: string, excludeId?: string) {
    const filter: Record<string, unknown> = {
      email: email.toLowerCase().trim(),
      isDeleted: false,
    };
    if (excludeId) {
      filter._id = { $ne: new Types.ObjectId(excludeId) };
    }
    return this.userModel.exists(filter).exec();
  }

  existsByEmployeeId(employeeId: string, excludeId?: string) {
    const filter: Record<string, unknown> = {
      employeeId: employeeId.trim(),
      isDeleted: false,
    };
    if (excludeId) {
      filter._id = { $ne: new Types.ObjectId(excludeId) };
    }
    return this.userModel.exists(filter).exec();
  }

  async findInternalByPhone(phone: string, excludeUserId?: string) {
    const normalizedPhone = normalizeComparablePhone(phone);
    if (!normalizedPhone) {
      return null;
    }

    const filter: Record<string, unknown> = {
      isDeleted: false,
      role: { $in: INTERNAL_ROLES },
    };
    if (excludeUserId) {
      filter._id = { $ne: new Types.ObjectId(excludeUserId) };
    }

    const users = await this.userModel.find(filter).select('phone').exec();

    return (
      users.find((user) => normalizeComparablePhone(user.phone) === normalizedPhone) ?? null
    );
  }

  async findContactByPhone(phone: string) {
    const normalizedPhone = normalizePhoneDigits(phone);
    if (!normalizedPhone) {
      return null;
    }

    const contacts = await this.contactModel.find({ isDeleted: false }).select('mobile').exec();
    return (
      contacts.find((contact) => normalizePhoneDigits(contact.mobile) === normalizedPhone) ?? null
    );
  }

  private buildListFilter(options: UserQueryOptions) {
    const filter: Record<string, unknown> = {
      isDeleted: false,
      role: { $in: INTERNAL_ROLES },
    };

    if (options.search?.trim()) {
      const term = options.search.trim();
      filter.$or = [
        { name: { $regex: term, $options: 'i' } },
        { email: { $regex: term, $options: 'i' } },
        { employeeId: { $regex: term, $options: 'i' } },
        { firstName: { $regex: term, $options: 'i' } },
        { lastName: { $regex: term, $options: 'i' } },
      ];
    }

    if (options.departmentId) {
      filter.departmentId = new Types.ObjectId(options.departmentId);
    }
    if (options.teamId) {
      filter.teamId = new Types.ObjectId(options.teamId);
    }
    if (options.role) {
      filter.role = options.role;
    }
    if (options.status) {
      filter.status = options.status;
    }
    if (options.invitationStatus) {
      filter.invitationStatus = options.invitationStatus;
    }

    if (options.dateOfJoiningFrom || options.dateOfJoiningTo) {
      const range: Record<string, Date> = {};
      if (options.dateOfJoiningFrom) {
        range.$gte = new Date(options.dateOfJoiningFrom);
      }
      if (options.dateOfJoiningTo) {
        range.$lte = new Date(options.dateOfJoiningTo);
      }
      filter.dateOfJoining = range;
    }

    return filter;
  }
}
