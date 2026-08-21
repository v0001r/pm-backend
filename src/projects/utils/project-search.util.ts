export function buildProjectSearchMatch(search: string | undefined) {
  const term = search?.trim();
  if (!term) {
    return null;
  }

  const regex = { $regex: term, $options: 'i' };

  return {
    $or: [
      { projectId: regex },
      { name: regex },
      { 'customer.customerId': regex },
      { 'customer.companyName': regex },
      { 'customer.name': regex },
      { 'customer.email': regex },
      { 'customer.primaryContactName': regex },
      { 'customer.primaryContactEmail': regex },
    ],
  };
}
