import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CustomerActivityAction } from '../../common/enums';
import { CustomerActivity, CustomerActivityDocument } from '../schemas/customer-activity.schema';

@Injectable()
export class CustomerActivitiesRepository {
  constructor(
    @InjectModel(CustomerActivity.name)
    private readonly activityModel: Model<CustomerActivityDocument>,
  ) {}

  create(data: {
    customerId: string;
    action: CustomerActivityAction;
    performedBy?: string | null;
    metadata?: Record<string, unknown> | null;
  }) {
    return this.activityModel.create({
      customerId: new Types.ObjectId(data.customerId),
      action: data.action,
      ...(data.performedBy && { performedBy: new Types.ObjectId(data.performedBy) }),
      metadata: data.metadata ?? null,
    });
  }

  findByCustomerId(customerId: string, limit = 20) {
    return this.activityModel
      .find({ customerId: new Types.ObjectId(customerId) })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('performedBy', 'name firstName lastName email')
      .exec();
  }
}
