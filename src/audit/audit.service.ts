import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuditLog, AuditLogDocument } from './schemas/audit-log.schema';

export interface AuditLogInput {
  userId: string;
  action: string;
  module: string;
  description: string;
  entityType?: string;
  entityId?: string;
  customerId?: string;
  oldValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
  ip?: string;
}

@Injectable()
export class AuditService {
  constructor(@InjectModel(AuditLog.name) private readonly auditModel: Model<AuditLogDocument>) {}

  log(input: AuditLogInput) {
    return this.auditModel.create({
      userId: new Types.ObjectId(input.userId),
      action: input.action,
      module: input.module,
      description: input.description,
      entityType: input.entityType ?? '',
      ...(input.entityId && { entityId: new Types.ObjectId(input.entityId) }),
      ...(input.customerId && { customerId: new Types.ObjectId(input.customerId) }),
      oldValue: input.oldValue ?? null,
      newValue: input.newValue ?? null,
      ip: input.ip ?? '',
    });
  }
}
