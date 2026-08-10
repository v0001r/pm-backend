import type { UserDocument } from '../schemas/user.schema';

export function serializeUser(user: UserDocument | Record<string, unknown>) {
  const plain =
    typeof (user as UserDocument).toObject === 'function'
      ? (user as UserDocument).toObject()
      : { ...user };

  const obj = { ...(plain as Record<string, unknown>) };
  delete obj.password;
  delete obj.__v;

  const id = obj._id ? String(obj._id) : (obj.id as string | undefined);

  return {
    ...obj,
    id,
    _id: id,
  } as Record<string, unknown> & { id?: string; _id?: string };
}

export function buildFullName(firstName?: string, lastName?: string, fallback = '') {
  const name = [firstName, lastName].filter(Boolean).join(' ').trim();
  return name || fallback;
}
