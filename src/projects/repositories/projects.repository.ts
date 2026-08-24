import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, PipelineStage, Types } from 'mongoose';
import {
  buildPaginatedResult,
  normalizePagination,
  PaginatedResult,
} from '../../common/interfaces/pagination.interface';
import { ProjectQueryOptions, ProjectDeadlineFilter } from '../interfaces/project-query.interface';
import { buildDeadlineFilter, buildInclusiveDateRangeFilter } from '../utils/date-filter.util';
import { buildProjectSearchMatch } from '../utils/project-search.util';
import { Project, ProjectDocument } from '../schemas/project.schema';
import type { ProjectSortField } from '../interfaces/project-query.interface';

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

  existsByName(name: string, excludeId?: string) {
    const filter: Record<string, unknown> = {
      name: name.trim(),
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

    const searchMatch = buildProjectSearchMatch(options.search);
    if (searchMatch) {
      pipeline.push({ $match: searchMatch });
    }

    const countPipeline: PipelineStage[] = [...pipeline, { $count: 'total' }];
    const dataPipeline: PipelineStage[] = [
      ...pipeline,
      ...this.buildSortPipeline(options),
      { $skip: skip },
      { $limit: limit },
      {
        $project: {
          _id: 1,
          projectId: 1,
          name: 1,
          customerId: 1,
          customerName: {
            $ifNull: ['$customer.companyName', '$customer.name'],
          },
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
      { $unset: ['teamMeta', '_sortName', '_sortMissing', '_sortDate'] },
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

    const startDateRange = buildInclusiveDateRangeFilter(
      'startDate',
      options.startDateFrom,
      options.startDateTo,
    );
    if (startDateRange) {
      Object.assign(match, startDateRange);
    }

    const endDateRange = buildInclusiveDateRangeFilter(
      'endDate',
      options.endDateFrom,
      options.endDateTo,
    );
    if (endDateRange) {
      Object.assign(match, endDateRange);
    }

    // Preset deadline chips (expired/today/...) — custom ranges use endDateFrom/To above.
    if (options.deadline && options.deadline !== ProjectDeadlineFilter.CUSTOM) {
      const presetDeadlineFilter = buildDeadlineFilter(options.deadline);
      if (presetDeadlineFilter) {
        Object.assign(match, presetDeadlineFilter);
      }
    }

    return match;
  }

  private buildSortPipeline(options: ProjectQueryOptions): PipelineStage[] {
    const order: 1 | -1 = options.sortOrder === 'asc' ? 1 : -1;
    const field: ProjectSortField = options.sortBy ?? 'createdAt';

    if (field === 'name') {
      return [
        {
          $addFields: {
            _sortName: { $toLower: { $ifNull: ['$name', ''] } },
          },
        },
        { $sort: { _sortName: order, _id: 1 } },
      ];
    }

    if (field === 'startDate' || field === 'endDate') {
      return [
        {
          $addFields: {
            _sortMissing: {
              $cond: [{ $eq: [{ $ifNull: [`$${field}`, null] }, null] }, 1, 0],
            },
            _sortDate: `$${field}`,
          },
        },
        // Missing/null dates always last, regardless of asc/desc.
        { $sort: { _sortMissing: 1, _sortDate: order, _id: 1 } },
      ];
    }

    // Default / createdAt — "Recently updated" uses createdAt desc when omitted.
    return [{ $sort: { createdAt: order, _id: 1 } }];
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
            customerName: {
            $ifNull: ['$customer.companyName', '$customer.name'],
          },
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
