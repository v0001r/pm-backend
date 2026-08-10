import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { TimesheetStatus } from '../../common/enums';
import { Timesheet, TimesheetDocument } from '../schemas/timesheet.schema';

@Injectable()
export class TimesheetsRepository {
  constructor(@InjectModel(Timesheet.name) private readonly timesheetModel: Model<TimesheetDocument>) {}

  countActiveByMemberId(memberId: string) {
    return this.timesheetModel.countDocuments({
      memberId: new Types.ObjectId(memberId),
      status: { $in: [TimesheetStatus.DRAFT, TimesheetStatus.SUBMITTED] },
    });
  }

  sumApprovedHoursByProject(projectId: string) {
    return this.timesheetModel
      .aggregate([
        {
          $match: {
            projectId: new Types.ObjectId(projectId),
            status: TimesheetStatus.APPROVED,
          },
        },
        { $group: { _id: null, totalHours: { $sum: '$hours' } } },
      ])
      .exec()
      .then((rows) => rows[0]?.totalHours ?? 0);
  }

  countPendingByProjectAndEmployee(projectId: string, employeeId: string) {
    return this.timesheetModel.countDocuments({
      projectId: new Types.ObjectId(projectId),
      employeeId: new Types.ObjectId(employeeId),
      status: { $in: [TimesheetStatus.DRAFT, TimesheetStatus.SUBMITTED] },
    });
  }
}
