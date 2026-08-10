import { Injectable } from '@nestjs/common';
import { ProjectTicketsRepository } from '../repositories/project-tickets.repository';
import { TimesheetsRepository } from '../repositories/timesheets.repository';

export interface ProjectProgressStrategy {
  calculate(projectId: string, maxHours: number): Promise<number>;
}

@Injectable()
export class TicketBasedProgressStrategy implements ProjectProgressStrategy {
  constructor(private readonly ticketsRepository: ProjectTicketsRepository) {}

  async calculate(projectId: string, _maxHours: number): Promise<number> {
    const [total, completed] = await Promise.all([
      this.ticketsRepository.countByProject(projectId),
      this.ticketsRepository.countCompletedByProject(projectId),
    ]);

    if (total === 0) {
      return 0;
    }

    return Math.round((completed / total) * 100);
  }
}

@Injectable()
export class HoursBasedProgressStrategy implements ProjectProgressStrategy {
  constructor(private readonly timesheetsRepository: TimesheetsRepository) {}

  async calculate(projectId: string, maxHours: number): Promise<number> {
    if (maxHours <= 0) {
      return 0;
    }

    const consumed = await this.timesheetsRepository.sumApprovedHoursByProject(projectId);
    return Math.min(100, Math.round((consumed / maxHours) * 100));
  }
}

@Injectable()
export class ProjectProgressService {
  constructor(
    private readonly ticketStrategy: TicketBasedProgressStrategy,
    private readonly hoursStrategy: HoursBasedProgressStrategy,
  ) {}

  /**
   * Default strategy combines ticket completion (70%) and hours consumed (30%).
   * Override or extend strategies without changing callers.
   */
  async calculate(projectId: string, maxHours: number): Promise<number> {
    const [ticketProgress, hoursProgress] = await Promise.all([
      this.ticketStrategy.calculate(projectId, maxHours),
      this.hoursStrategy.calculate(projectId, maxHours),
    ]);

    if (ticketProgress === 0 && hoursProgress === 0) {
      return 0;
    }

    return Math.min(100, Math.round(ticketProgress * 0.7 + hoursProgress * 0.3));
  }
}
