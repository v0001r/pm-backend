import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { TicketStatus } from '../../common/enums';
import { Ticket, TicketDocument } from '../../tickets/schemas/ticket.schema';

const CLOSED_STATUSES = [TicketStatus.RESOLVED, TicketStatus.CLOSED];

@Injectable()
export class ProjectTicketsRepository {
  constructor(@InjectModel(Ticket.name) private readonly ticketModel: Model<TicketDocument>) {}

  countByProject(projectId: string) {
    return this.ticketModel.countDocuments({
      projectId: new Types.ObjectId(projectId),
      isDeleted: false,
    });
  }

  countOpenByProject(projectId: string) {
    return this.ticketModel.countDocuments({
      projectId: new Types.ObjectId(projectId),
      status: { $nin: CLOSED_STATUSES },
    });
  }

  countCompletedByProject(projectId: string) {
    return this.ticketModel.countDocuments({
      projectId: new Types.ObjectId(projectId),
      status: { $in: CLOSED_STATUSES },
    });
  }

  countPendingByProjectAndAssignee(projectId: string, employeeId: string) {
    return this.ticketModel.countDocuments({
      projectId: new Types.ObjectId(projectId),
      assignedTo: new Types.ObjectId(employeeId),
      status: { $nin: CLOSED_STATUSES },
    });
  }
}
