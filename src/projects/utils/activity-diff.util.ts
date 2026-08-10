export function pickChanges(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  fields: string[],
): { oldValue: Record<string, unknown>; newValue: Record<string, unknown> } {
  const oldValue: Record<string, unknown> = {};
  const newValue: Record<string, unknown> = {};

  for (const field of fields) {
    const prev = before[field];
    const next = after[field];

    if (JSON.stringify(prev) !== JSON.stringify(next)) {
      oldValue[field] = prev ?? null;
      newValue[field] = next ?? null;
    }
  }

  return { oldValue, newValue };
}

export function hasChanges(oldValue: Record<string, unknown>, newValue: Record<string, unknown>) {
  return Object.keys(newValue).length > 0;
}
