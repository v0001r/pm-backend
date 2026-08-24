import { BadRequestException } from '@nestjs/common';
import { ProjectDeadlineFilter } from '../interfaces/project-query.interface';

const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function parseCalendarDate(value: string, field: string): Date {
  if (!CALENDAR_DATE_PATTERN.test(value)) {
    throw new BadRequestException(`${field} must be a valid date (YYYY-MM-DD).`);
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new BadRequestException(`${field} must be a valid date (YYYY-MM-DD).`);
  }

  return date;
}

export function utcStartOfDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0));
}

export function utcEndOfDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999),
  );
}

function addUtcDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return utcStartOfDay(next);
}

export function assertDateRangeOrder(
  from: Date | undefined,
  to: Date | undefined,
  fromField: string,
  toField: string,
) {
  if (from && to && from.getTime() > to.getTime()) {
    throw new BadRequestException(`${fromField} cannot be after ${toField}.`);
  }
}

export function buildInclusiveDateRangeFilter(
  field: 'startDate' | 'endDate',
  from?: Date,
  to?: Date,
): Record<string, unknown> | null {
  if (!from && !to) {
    return null;
  }

  const range: Record<string, Date> = {};
  if (from) {
    range.$gte = utcStartOfDay(from);
  }
  if (to) {
    range.$lte = utcEndOfDay(to);
  }

  // End-date range filters exclude projects with no endDate.
  if (field === 'endDate') {
    return {
      [field]: {
        ...range,
        $ne: null,
        $exists: true,
      },
    };
  }

  return { [field]: range };
}

export function buildDeadlineFilter(
  deadline?: ProjectDeadlineFilter,
  endDateFrom?: Date,
  endDateTo?: Date,
): Record<string, unknown> | null {
  if (!deadline) {
    return null;
  }

  const today = utcStartOfDay(new Date());

  switch (deadline) {
    case ProjectDeadlineFilter.EXPIRED:
      return { endDate: { $lt: today, $ne: null } };

    case ProjectDeadlineFilter.TODAY:
      return { endDate: { $gte: today, $lte: utcEndOfDay(today) } };

    case ProjectDeadlineFilter.TOMORROW: {
      const tomorrow = addUtcDays(today, 1);
      return { endDate: { $gte: tomorrow, $lte: utcEndOfDay(tomorrow) } };
    }

    case ProjectDeadlineFilter.NEXT_7_DAYS:
      return {
        endDate: {
          $gte: today,
          $lte: utcEndOfDay(addUtcDays(today, 7)),
        },
      };

    case ProjectDeadlineFilter.NEXT_15_DAYS:
      return {
        endDate: {
          $gte: today,
          $lte: utcEndOfDay(addUtcDays(today, 15)),
        },
      };

    case ProjectDeadlineFilter.CUSTOM: {
      // Independent endDateFrom/endDateTo filters handle custom ranges.
      // Keep CUSTOM as a no-op so callers can still send deadline=custom.
      if (!endDateFrom && !endDateTo) {
        return null;
      }
      return buildInclusiveDateRangeFilter('endDate', endDateFrom, endDateTo);
    }

    default:
      return null;
  }
}
