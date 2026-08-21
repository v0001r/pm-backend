import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { InvitationStatus } from '../../common/enums';
import {
  CustomerInvitation,
  CustomerInvitationDocument,
} from '../schemas/customer-invitation.schema';

@Injectable()
export class InvitationsRepository {
  constructor(
    @InjectModel(CustomerInvitation.name)
    private readonly invitationModel: Model<CustomerInvitationDocument>,
  ) {}

  create(data: Partial<CustomerInvitation>) {
    return this.invitationModel.create(data);
  }

  findById(id: string) {
    return this.invitationModel.findById(id).exec();
  }

  findByToken(token: string) {
    return this.invitationModel.findOne({ token }).exec();
  }

  findPendingByContactId(contactId: string) {
    return this.invitationModel
      .findOne({
        contactId: new Types.ObjectId(contactId),
        status: InvitationStatus.PENDING,
      })
      .sort({ createdAt: -1 })
      .exec();
  }

  findLatestByContactId(contactId: string) {
    return this.invitationModel
      .findOne({ contactId: new Types.ObjectId(contactId) })
      .sort({ createdAt: -1 })
      .exec();
  }

  markSuperseded(id: string, supersededBy: string) {
    return this.invitationModel
      .findByIdAndUpdate(
        id,
        {
          status: InvitationStatus.EXPIRED,
          supersededBy: new Types.ObjectId(supersededBy),
        },
        { new: true },
      )
      .exec();
  }

  markAccepted(id: string) {
    return this.invitationModel
      .findByIdAndUpdate(
        id,
        { status: InvitationStatus.ACCEPTED, acceptedAt: new Date() },
        { new: true },
      )
      .exec();
  }

  markExpired(id: string) {
    return this.invitationModel
      .findByIdAndUpdate(id, { status: InvitationStatus.EXPIRED }, { new: true })
      .exec();
  }

  findInvitationsPastExpiry(now: Date) {
    return this.invitationModel
      .find({
        status: { $in: [InvitationStatus.PENDING, InvitationStatus.RESENT] },
        expiresAt: { $lt: now },
      })
      .exec();
  }

  findLatestByCustomerId(customerId: string) {
    return this.invitationModel
      .findOne({ customerId: new Types.ObjectId(customerId) })
      .sort({ sentAt: -1, createdAt: -1 })
      .exec();
  }

  findDistinctCustomerIdsWithSentInvitations() {
    return this.invitationModel.distinct('customerId', { sentAt: { $ne: null } }).exec();
  }

  findDistinctCustomerIdsWithExpiredInvitations() {
    return this.invitationModel.distinct('customerId', { status: InvitationStatus.EXPIRED }).exec();
  }
}
