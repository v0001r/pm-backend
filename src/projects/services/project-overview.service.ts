import { Injectable } from '@nestjs/common';
import { ProjectTicketsRepository } from '../repositories/project-tickets.repository';
import { TimesheetsRepository } from '../repositories/timesheets.repository';

export interface ProjectOverviewStats {
  totalMembers: number;
  totalTickets: number;
  openTickets: number;
  completedTickets: number;
  consumedHours: number;
  pendingHours: number;
  remainingHours: number;
}

@Injectable()
export class ProjectOverviewService {
  constructor(
    private readonly ticketsRepository: ProjectTicketsRepository,
    private readonly timesheetsRepository: TimesheetsRepository,
  ) {}

  async getOverviewStats(
    projectId: string,
    maxHours: number,
    memberCount: number,
  ): Promise<ProjectOverviewStats> {
    const [totalTickets, openTickets, completedTickets, consumedHours] = await Promise.all([
      this.ticketsRepository.countByProject(projectId),
      this.ticketsRepository.countOpenByProject(projectId),
      this.ticketsRepository.countCompletedByProject(projectId),
      this.timesheetsRepository.sumApprovedHoursByProject(projectId),
    ]);

    const pendingHours = Math.max(maxHours - consumedHours, 0);

    return {
      totalMembers: memberCount,
      totalTickets,
      openTickets,
      completedTickets,
      consumedHours,
      pendingHours,
      remainingHours: pendingHours,
    };
  }
}
