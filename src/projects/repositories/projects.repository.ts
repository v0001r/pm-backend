import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, PipelineStage, Types } from 'mongoose';
import {
  buildPaginatedResult,
  normalizePagination,
  PaginatedResult,
} from '../../common/interfaces/pagination.interface';
import { ProjectQueryOptions } from '../interfaces/project-query.interface';
import { buildDeadlineFilter } from '../utils/date-filter.util';
import { Project, ProjectDocument } from '../schemas/project.schema';

export interface CreateProjectInput {
  projectId: string;
  name: string;
  customerId: string;
  description?: string;
  startDate: Date;
  endDate?: Date | null;
  maxHours: number;
  label?: string;
  status: Project['status'];
  progressPercentage?: number;
  createdBy: string;
  updatedBy?: string;
}

export interface UpdateProjectInput {
  name?: string;
  customerId?: string;
  description?: string;
  startDate?: Date;
  endDate?: Date | null;
  maxHours?: number;
  label?: string;
  status?: Project['status'];
  progressPercentage?: number;
  updatedBy?: string;
}

@Injectable()
export class ProjectsRepository {
  constructor(@InjectModel(Project.name) private readonly projectModel: Model<ProjectDocument>) {}

  create(data: CreateProjectInput) {
    return this.projectModel.create({
      ...data,
      customerId: new Types.ObjectId(data.customerId),
      createdBy: new Types.ObjectId(data.createdBy),
      updatedBy: data.updatedBy ? new Types.ObjectId(data.updatedBy) : undefined,
    });
  }

  findById(id: string) {
    return this.projectModel.findOne({ _id: id, isDeleted: false }).exec();
  }

  findByIdWithCustomer(id: string) {
    return this.aggregateListing({ _id: new Types.ObjectId(id), isDeleted: false }).then(
      (rows) => rows[0] ?? null,
    );
  }

  findByProjectId(projectId: string) {
    return this.projectModel.findOne({ projectId, isDeleted: false }).exec();
  }

  updateById(id: string, data: UpdateProjectInput) {
    const { customerId, updatedBy, ...rest } = data;
    const payload: Partial<Project> = {
      ...rest,
      ...(customerId !== undefined && { customerId: new Types.ObjectId(customerId) }),
      ...(updatedBy !== undefined && { updatedBy: new Types.ObjectId(updatedBy) }),
    };

    return this.projectModel
      .findOneAndUpdate({ _id: id, isDeleted: false }, payload, { new: true, runValidators: true })
      .exec();
  }

  softDeleteById(id: string) {
    return this.projectModel
      .findOneAndUpdate(
        { _id: id, isDeleted: false },
        { isDeleted: true, deletedAt: new Date() },
        { new: true },
      )
      .exec();
  }

  existsByNameAndCustomer(name: string, customerId: string, excludeId?: string) {
    const filter: Record<string, unknown> = {
      name: name.trim(),
      customerId: new Types.ObjectId(customerId),
      isDeleted: false,
    };
    if (excludeId) {
      filter._id = { $ne: new Types.ObjectId(excludeId) };
    }
    return this.projectModel.exists(filter).exec();
  }

  async findPaginated(options: ProjectQueryOptions = {}): Promise<PaginatedResult<Record<string, unknown>>> {
    const { page, limit, skip } = normalizePagination(options);
    const match = this.buildMatchStage(options);
    const sort = this.buildSortStage(options);

    const pipeline: PipelineStage[] = [
      { $match: match },
      {
        $lookup: {
          from: 'customers',
          localField: 'customerId',
          foreignField: '_id',
          as: 'customer',
        },
      },
      { $unwind: { path: '$customer', preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: 'project_members',
          let: { pid: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [{ $eq: ['$projectId', '$$pid'] }, { $ne: ['$status', 'Removed'] }],
                },
              },
            },
            { $sort: { assignedDate: -1 } },
            {
              $lookup: {
                from: 'users',
                localField: 'employeeId',
                foreignField: '_id',
                as: 'employee',
              },
            },
            { $unwind: { path: '$employee', preserveNullAndEmptyArrays: false } },
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                preview: {
                  $push: {
                    name: {
                      $cond: [
                        { $and: [{ $ne: ['$employee.name', null] }, { $ne: ['$employee.name', ''] }] },
                        '$employee.name',
                        {
                          $trim: {
                            input: {
                              $concat: [
                                { $ifNull: ['$employee.firstName', ''] },
                                ' ',
                                { $ifNull: ['$employee.lastName', ''] },
                              ],
                            },
                          },
                        },
                      ],
                    },
                  },
                },
              },
            },
          ],
          as: 'teamMeta',
        },
      },
    ];

    if (options.search?.trim()) {
      const term = options.search.trim();
      pipeline.push({
        $match: {
          $or: [
            { projectId: { $regex: term, $options: 'i' } },
            { name: { $regex: term, $options: 'i' } },
            { 'customer.name': { $regex: term, $options: 'i' } },
          ],
        },
      });
    }

    const countPipeline: PipelineStage[] = [...pipeline, { $count: 'total' }];
    const dataPipeline: PipelineStage[] = [
      ...pipeline,
      { $sort: sort },
      { $skip: skip },
      { $limit: limit },
      {
        $project: {
          _id: 1,
          projectId: 1,
          name: 1,
          customerId: 1,
          customerName: '$customer.name',
          label: 1,
          startDate: 1,
          endDate: 1,
          progressPercentage: 1,
          status: 1,
          maxHours: 1,
          memberCount: { $ifNull: [{ $arrayElemAt: ['$teamMeta.total', 0] }, 0] },
          memberPreview: {
            $slice: [{ $ifNull: [{ $arrayElemAt: ['$teamMeta.preview', 0] }, []] }, 3],
          },
          createdAt: 1,
          updatedAt: 1,
        },
      },
      { $unset: 'teamMeta' },
    ];

    const [countResult, items] = await Promise.all([
      this.projectModel.aggregate(countPipeline).exec(),
      this.projectModel.aggregate(dataPipeline).exec(),
    ]);

    const total = countResult[0]?.total ?? 0;
    return buildPaginatedResult(items, total, page, limit);
  }

  countByCustomer(customerId: string) {
    return this.projectModel.countDocuments({
      customerId: new Types.ObjectId(customerId),
      isDeleted: false,
    });
  }

  private buildMatchStage(options: ProjectQueryOptions): Record<string, unknown> {
    const match: Record<string, unknown> = {
      isDeleted: options.includeDeleted ? undefined : false,
    };

    if (options.label?.trim()) {
      match.label = options.label.trim();
    }

    if (options.status) {
      match.status = options.status;
    }

    if (options.customerId) {
      match.customerId = new Types.ObjectId(options.customerId);
    }

    if (options.projectIds !== undefined) {
      match._id = { $in: options.projectIds.map((id) => new Types.ObjectId(id)) };
    }

    if (options.customerIds !== undefined) {
      match.customerId = { $in: options.customerIds.map((id) => new Types.ObjectId(id)) };
    }

    const deadlineFilter = buildDeadlineFilter(
      options.deadline,
      options.endDateFrom,
      options.endDateTo,
    );
    if (deadlineFilter) {
      Object.assign(match, deadlineFilter);
    }

    return match;
  }

  private buildSortStage(options: ProjectQueryOptions): Record<string, 1 | -1> {
    const order = options.sortOrder === 'asc' ? 1 : -1;
    const field = options.sortBy ?? 'createdAt';
    return { [field]: order };
  }

  private aggregateListing(match: Record<string, unknown>) {
    return this.projectModel
      .aggregate([
        { $match: match },
        {
          $lookup: {
            from: 'customers',
            localField: 'customerId',
            foreignField: '_id',
            as: 'customer',
          },
        },
        { $unwind: { path: '$customer', preserveNullAndEmptyArrays: true } },
        {
          $lookup: {
            from: 'users',
            localField: 'createdBy',
            foreignField: '_id',
            as: 'creator',
          },
        },
        { $unwind: { path: '$creator', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 1,
            projectId: 1,
            name: 1,
            customerId: 1,
            customerName: '$customer.name',
            customerEmail: '$customer.email',
            description: 1,
            startDate: 1,
            endDate: 1,
            maxHours: 1,
            progressPercentage: 1,
            label: 1,
            status: 1,
            createdBy: 1,
            updatedBy: 1,
            createdAt: 1,
            updatedAt: 1,
            creatorName: '$creator.name',
          },
        },
      ])
      .exec();
  }
}
