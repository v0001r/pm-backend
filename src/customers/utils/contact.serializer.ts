import type { ContactDocument } from '../schemas/contact.schema';

export function serializeContact(contact: ContactDocument | Record<string, unknown>) {
  const plain =
    typeof (contact as ContactDocument).toObject === 'function'
      ? (contact as ContactDocument).toObject()
      : { ...contact };

  return {
    ...plain,
    customerId: plain.customerId ? String(plain.customerId) : plain.customerId,
    userId: plain.userId ? String(plain.userId) : plain.userId ?? null,
  };
}
