import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  buildPaginatedResult,
  normalizePagination,
  PaginatedResult,
} from '../../common/interfaces/pagination.interface';
import { ProjectActivityAction } from '../../common/enums';
import { ProjectActivityQueryOptions } from '../interfaces/project-query.interface';
import { ProjectActivity, ProjectActivityDocument } from '../schemas/project-activity.schema';

export interface CreateProjectActivityInput {
  projectId: Types.ObjectId | string;
  action: ProjectActivityAction;
  performedBy: Types.ObjectId | string;
  oldValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class ProjectActivitiesRepository {
  constructor(
    @InjectModel(ProjectActivity.name)
    private readonly activityModel: Model<ProjectActivityDocument>,
  ) {}

  create(data: CreateProjectActivityInput) {
    return this.activityModel.create({
      ...data,
      projectId: new Types.ObjectId(data.projectId),
      performedBy: new Types.ObjectId(data.performedBy),
    });
  }

  async findPaginatedByProject(
    projectId: string,
    options: ProjectActivityQueryOptions = {},
  ): Promise<PaginatedResult<Record<string, unknown>>> {
    const { page, limit, skip } = normalizePagination(options);
    const projectObjectId = new Types.ObjectId(projectId);

    const pipeline = [
      { $match: { projectId: projectObjectId } },
      {
        $lookup: {
          from: 'users',
          localField: 'performedBy',
          foreignField: '_id',
          as: 'performer',
        },
      },
      { $unwind: { path: '$performer', preserveNullAndEmptyArrays: true } },
    ];

    const countPipeline = [...pipeline, { $count: 'total' }];
    const dataPipeline = [
      ...pipeline,
      { $sort: { createdAt: -1 } as const },
      { $skip: skip },
      { $limit: limit },
      {
        $project: {
          _id: 1,
          projectId: 1,
          action: 1,
          oldValue: 1,
          newValue: 1,
          metadata: 1,
          createdAt: 1,
          performedBy: 1,
          performerName: '$performer.name',
          performerEmail: '$performer.email',
        },
      },
    ];

    const [countResult, items] = await Promise.all([
      this.activityModel.aggregate(countPipeline).exec(),
      this.activityModel.aggregate(dataPipeline).exec(),
    ]);

    const total = countResult[0]?.total ?? 0;
    return buildPaginatedResult(items, total, page, limit);
  }
}
