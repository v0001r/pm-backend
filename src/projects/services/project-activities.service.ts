import { Injectable } from '@nestjs/common';
import { ProjectActivityAction } from '../../common/enums';
import { ProjectActivitiesRepository } from '../repositories/project-activities.repository';

@Injectable()
export class ProjectActivitiesService {
  constructor(private readonly activitiesRepository: ProjectActivitiesRepository) {}

  logProjectCreated(projectId: string, performedBy: string, snapshot: Record<string, unknown>) {
    return this.activitiesRepository.create({
      projectId,
      action: ProjectActivityAction.PROJECT_CREATED,
      performedBy,
      newValue: snapshot,
    });
  }

  logProjectUpdated(
    projectId: string,
    performedBy: string,
    oldValue: Record<string, unknown>,
    newValue: Record<string, unknown>,
  ) {
    return this.activitiesRepository.create({
      projectId,
      action: ProjectActivityAction.PROJECT_UPDATED,
      performedBy,
      oldValue,
      newValue,
    });
  }

  logStatusChanged(
    projectId: string,
    performedBy: string,
    oldStatus: string,
    newStatus: string,
  ) {
    return this.activitiesRepository.create({
      projectId,
      action: ProjectActivityAction.STATUS_CHANGED,
      performedBy,
      oldValue: { status: oldStatus },
      newValue: { status: newStatus },
    });
  }

  logMemberAdded(
    projectId: string,
    performedBy: string,
    memberSnapshot: Record<string, unknown>,
  ) {
    return this.activitiesRepository.create({
      projectId,
      action: ProjectActivityAction.MEMBER_ADDED,
      performedBy,
      newValue: memberSnapshot,
    });
  }

  logMemberRemoved(
    projectId: string,
    performedBy: string,
    memberSnapshot: Record<string, unknown>,
  ) {
    return this.activitiesRepository.create({
      projectId,
      action: ProjectActivityAction.MEMBER_REMOVED,
      performedBy,
      oldValue: memberSnapshot,
    });
  }

  logHoursUpdated(
    projectId: string,
    performedBy: string,
    oldValue: Record<string, unknown>,
    newValue: Record<string, unknown>,
  ) {
    return this.activitiesRepository.create({
      projectId,
      action: ProjectActivityAction.HOURS_UPDATED,
      performedBy,
      oldValue,
      newValue,
    });
  }

  findByProject(projectId: string, page?: number, limit?: number) {
    return this.activitiesRepository.findPaginatedByProject(projectId, { page, limit });
  }
}
