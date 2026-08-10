import { Types } from 'mongoose';

export function resolveEntityId(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === 'string') return value;
  if (value instanceof Types.ObjectId) return value.toString();

  if (typeof value === 'object') {
    const record = value as { _id?: unknown; id?: unknown };
    if (record._id != null) return resolveEntityId(record._id);
    if (record.id != null) return resolveEntityId(record.id);
  }

  return null;
}
