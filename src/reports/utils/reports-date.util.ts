export type DateRange = {
  from: Date;
  to: Date;
  previousFrom: Date;
  previousTo: Date;
};

export function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function percentChange(current: number, previous: number) {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export function resolveDateRange(dateFrom?: string, dateTo?: string): DateRange {
  const now = new Date();
  const to = dateTo ? endOfDay(new Date(dateTo)) : endOfDay(now);
  const from = dateFrom ? startOfDay(new Date(dateFrom)) : startOfDay(new Date(to.getTime() - 29 * 86400000));

  const rangeMs = to.getTime() - from.getTime();
  const previousTo = endOfDay(new Date(from.getTime() - 86400000));
  const previousFrom = startOfDay(new Date(previousTo.getTime() - rangeMs));

  return { from, to, previousFrom, previousTo };
}

export function formatDurationMinutes(minutes: number | null | undefined) {
  if (minutes == null || Number.isNaN(minutes)) return null;
  if (minutes < 1) return '<1m';
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const hours = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (hours < 24) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

export function percentile(sortedValues: number[], p: number) {
  if (sortedValues.length === 0) return null;
  const index = Math.ceil((p / 100) * sortedValues.length) - 1;
  return sortedValues[Math.max(0, index)];
}
