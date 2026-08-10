import { ProjectDeadlineFilter } from '../interfaces/project-query.interface';

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function buildDeadlineFilter(
  deadline?: ProjectDeadlineFilter,
  endDateFrom?: Date,
  endDateTo?: Date,
): Record<string, unknown> | null {
  if (!deadline) {
    return null;
  }

  const today = startOfDay(new Date());

  switch (deadline) {
    case ProjectDeadlineFilter.EXPIRED:
      return { endDate: { $lt: today, $ne: null } };

    case ProjectDeadlineFilter.TODAY:
      return { endDate: { $gte: today, $lte: endOfDay(today) } };

    case ProjectDeadlineFilter.TOMORROW: {
      const tomorrow = addDays(today, 1);
      return { endDate: { $gte: tomorrow, $lte: endOfDay(tomorrow) } };
    }

    case ProjectDeadlineFilter.NEXT_7_DAYS:
      return {
        endDate: {
          $gte: today,
          $lte: endOfDay(addDays(today, 7)),
        },
      };

    case ProjectDeadlineFilter.NEXT_15_DAYS:
      return {
        endDate: {
          $gte: today,
          $lte: endOfDay(addDays(today, 15)),
        },
      };

    case ProjectDeadlineFilter.CUSTOM: {
      if (!endDateFrom && !endDateTo) {
        return null;
      }
      const range: Record<string, Date> = {};
      if (endDateFrom) range.$gte = startOfDay(endDateFrom);
      if (endDateTo) range.$lte = endOfDay(endDateTo);
      return { endDate: range };
    }

    default:
      return null;
  }
}
