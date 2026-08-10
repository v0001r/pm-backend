import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  buildPaginatedResult,
  normalizePagination,
  PaginatedResult,
} from '../../common/interfaces/pagination.interface';
import { ProjectMemberStatus } from '../../common/enums';
import { ProjectMemberQueryOptions } from '../interfaces/project-query.interface';
import { ProjectMember, ProjectMemberDocument } from '../schemas/project-member.schema';

export interface CreateProjectMemberInput {
  projectId: string;
  employeeId: string;
  internalHours: number;
  externalHours: number;
  assignedBy: string;
  status: ProjectMemberStatus;
}

@Injectable()
export class ProjectMembersRepository {
  constructor(
    @InjectModel(ProjectMember.name) private readonly memberModel: Model<ProjectMemberDocument>,
  ) {}

  create(data: CreateProjectMemberInput) {
    return this.memberModel.create({
      ...data,
      projectId: new Types.ObjectId(data.projectId),
      employeeId: new Types.ObjectId(data.employeeId),
      assignedBy: new Types.ObjectId(data.assignedBy),
    });
  }

  findById(id: string) {
    return this.memberModel.findById(id).exec();
  }

  findByProjectAndEmployee(projectId: string, employeeId: string) {
    return this.memberModel
      .findOne({
        projectId: new Types.ObjectId(projectId),
        employeeId: new Types.ObjectId(employeeId),
        status: { $ne: ProjectMemberStatus.REMOVED },
      })
      .exec();
  }

  findActiveByProject(projectId: string) {
    return this.memberModel
      .find({
        projectId: new Types.ObjectId(projectId),
        status: ProjectMemberStatus.ACTIVE,
      })
      .sort({ assignedDate: -1 })
      .exec();
  }

  async findPaginatedByProject(
    projectId: string,
    options: ProjectMemberQueryOptions = {},
  ): Promise<PaginatedResult<Record<string, unknown>>> {
    const { page, limit, skip } = normalizePagination(options);

    const match: Record<string, unknown> = {
      projectId: new Types.ObjectId(projectId),
      status: { $ne: ProjectMemberStatus.REMOVED },
    };

    const pipeline = [
      { $match: match },
      {
        $lookup: {
          from: 'users',
          localField: 'employeeId',
          foreignField: '_id',
          as: 'employee',
        },
      },
      { $unwind: '$employee' },
    ];

    if (options.search?.trim()) {
      const term = options.search.trim();
      pipeline.push({
        $match: {
          $or: [
            { 'employee.name': { $regex: term, $options: 'i' } },
            { 'employee.designation': { $regex: term, $options: 'i' } },
          ],
        },
      } as never);
    }

    const countPipeline = [...pipeline, { $count: 'total' }];
    const dataPipeline = [
      ...pipeline,
      { $sort: { assignedDate: -1 } as const },
      { $skip: skip },
      { $limit: limit },
      {
        $project: {
          _id: 1,
          projectId: 1,
          employeeId: 1,
          employeeName: '$employee.name',
          designation: '$employee.designation',
          internalHours: 1,
          externalHours: 1,
          assignedDate: 1,
          status: 1,
          assignedBy: 1,
        },
      },
    ];

    const [countResult, items] = await Promise.all([
      this.memberModel.aggregate(countPipeline).exec(),
      this.memberModel.aggregate(dataPipeline).exec(),
    ]);

    const total = countResult[0]?.total ?? 0;
    return buildPaginatedResult(items, total, page, limit);
  }

  updateById(id: string, data: Partial<ProjectMember>) {
    return this.memberModel
      .findByIdAndUpdate(id, data, { new: true, runValidators: true })
      .exec();
  }

  markRemoved(id: string) {
    return this.memberModel
      .findByIdAndUpdate(id, { status: ProjectMemberStatus.REMOVED }, { new: true })
      .exec();
  }

  countActiveByProject(projectId: string) {
    return this.memberModel.countDocuments({
      projectId: new Types.ObjectId(projectId),
      status: ProjectMemberStatus.ACTIVE,
    });
  }

  sumAllocatedHours(projectId: string) {
    return this.memberModel
      .aggregate([
        {
          $match: {
            projectId: new Types.ObjectId(projectId),
            status: ProjectMemberStatus.ACTIVE,
          },
        },
        {
          $group: {
            _id: null,
            internalHours: { $sum: '$internalHours' },
            externalHours: { $sum: '$externalHours' },
          },
        },
      ])
      .exec()
      .then((rows) => rows[0] ?? { internalHours: 0, externalHours: 0 });
  }

  findProjectIdsByEmployee(employeeId: string) {
    return this.memberModel
      .find({
        employeeId: new Types.ObjectId(employeeId),
        status: ProjectMemberStatus.ACTIVE,
      })
      .distinct('projectId')
      .exec();
  }

  isActiveMember(projectId: string, employeeId: string) {
    return this.memberModel
      .exists({
        projectId: new Types.ObjectId(projectId),
        employeeId: new Types.ObjectId(employeeId),
        status: ProjectMemberStatus.ACTIVE,
      })
      .exec();
  }
}
