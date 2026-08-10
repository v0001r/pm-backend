import type { CustomerDocument } from '../schemas/customer.schema';

type CustomerLike = CustomerDocument | Record<string, unknown>;

export function serializeCustomer(customer: CustomerLike) {
  const plain =
    typeof (customer as CustomerDocument).toObject === 'function'
      ? (customer as CustomerDocument).toObject()
      : { ...customer };

  const companyName = (plain.companyName as string | undefined) ?? (plain.name as string | undefined) ?? '';
  const name = (plain.name as string | undefined) ?? companyName;

  return {
    ...plain,
    companyName,
    name,
  };
}
