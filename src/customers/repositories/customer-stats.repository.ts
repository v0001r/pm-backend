import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { TicketStatus } from '../../common/enums';
import { Project, ProjectDocument } from '../../projects/schemas/project.schema';
import { Ticket, TicketDocument } from '../../tickets/schemas/ticket.schema';

const CLOSED_STATUSES = [TicketStatus.RESOLVED, TicketStatus.CLOSED];

@Injectable()
export class CustomerStatsRepository {
  constructor(
    @InjectModel(Project.name) private readonly projectModel: Model<ProjectDocument>,
    @InjectModel(Ticket.name) private readonly ticketModel: Model<TicketDocument>,
  ) {}

  async countProjects(customerId: string) {
    return this.projectModel.countDocuments({
      customerId: new Types.ObjectId(customerId),
      isDeleted: false,
    });
  }

  async countTickets(customerId: string) {
    const projectIds = await this.getProjectIds(customerId);
    if (!projectIds.length) return 0;
    return this.ticketModel.countDocuments({ projectId: { $in: projectIds } });
  }

  async countOpenTickets(customerId: string) {
    const projectIds = await this.getProjectIds(customerId);
    if (!projectIds.length) return 0;
    return this.ticketModel.countDocuments({
      projectId: { $in: projectIds },
      status: { $nin: CLOSED_STATUSES },
    });
  }

  async countClosedTickets(customerId: string) {
    const projectIds = await this.getProjectIds(customerId);
    if (!projectIds.length) return 0;
    return this.ticketModel.countDocuments({
      projectId: { $in: projectIds },
      status: { $in: CLOSED_STATUSES },
    });
  }

  private async getProjectIds(customerId: string) {
    return this.projectModel
      .find({ customerId: new Types.ObjectId(customerId), isDeleted: false })
      .distinct('_id')
      .exec();
  }
}
