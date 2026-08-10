import { UserDocument } from '../../users/schemas/user.schema';

export function sanitizeUser(user: UserDocument | Record<string, unknown>) {
  const raw =
    typeof (user as UserDocument).toObject === 'function'
      ? (user as UserDocument).toObject()
      : user;

  const obj = { ...(raw as Record<string, unknown>) };
  delete obj.password;
  delete obj.__v;

  const id = obj._id ? String(obj._id) : (obj.id as string | undefined);

  return {
    ...obj,
    id,
    _id: undefined,
  };
}
