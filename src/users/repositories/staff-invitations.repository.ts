import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { InvitationStatus } from '../../common/enums';
import { StaffInvitation, StaffInvitationDocument } from '../schemas/staff-invitation.schema';

@Injectable()
export class StaffInvitationsRepository {
  constructor(
    @InjectModel(StaffInvitation.name)
    private readonly invitationModel: Model<StaffInvitationDocument>,
  ) {}

  create(data: Partial<StaffInvitation>) {
    return this.invitationModel.create(data);
  }

  findByToken(token: string) {
    return this.invitationModel.findOne({ token }).exec();
  }

  findPendingByUserId(userId: string) {
    return this.invitationModel
      .findOne({ userId: new Types.ObjectId(userId), status: InvitationStatus.PENDING })
      .sort({ createdAt: -1 })
      .exec();
  }

  markAccepted(id: string) {
    return this.invitationModel
      .findByIdAndUpdate(id, { status: InvitationStatus.ACCEPTED, acceptedAt: new Date() }, { new: true })
      .exec();
  }

  markExpired(id: string) {
    return this.invitationModel
      .findByIdAndUpdate(id, { status: InvitationStatus.EXPIRED }, { new: true })
      .exec();
  }

  markSuperseded(id: string, supersededBy: string) {
    return this.invitationModel
      .findByIdAndUpdate(id, { status: InvitationStatus.EXPIRED, supersededBy: new Types.ObjectId(supersededBy) }, { new: true })
      .exec();
  }
}
