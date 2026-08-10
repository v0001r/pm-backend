import { Priority } from '../../common/enums';

const LEGACY_PRIORITY_MAP: Record<string, Priority> = {
  Critical: Priority.P1,
  High: Priority.P2,
  Medium: Priority.P3,
  Low: Priority.P4,
};

export function normalizePriority(priority?: Priority | string): Priority {
  if (!priority) return Priority.P3;
  if (Object.values(Priority).includes(priority as Priority)) {
    return priority as Priority;
  }
  return LEGACY_PRIORITY_MAP[priority] ?? Priority.P3;
}
