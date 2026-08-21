import { buildProjectSearchMatch } from './project-search.util';
import { buildPaginatedResult } from '../../common/interfaces/pagination.interface';

describe('buildProjectSearchMatch', () => {
  it('returns null for empty search', () => {
    expect(buildProjectSearchMatch(undefined)).toBeNull();
    expect(buildProjectSearchMatch('   ')).toBeNull();
  });

  it('matches project fields and customer company name', () => {
    const match = buildProjectSearchMatch('Acme');

    expect(match?.$or).toEqual(
      expect.arrayContaining([
        { projectId: { $regex: 'Acme', $options: 'i' } },
        { name: { $regex: 'Acme', $options: 'i' } },
        { 'customer.companyName': { $regex: 'Acme', $options: 'i' } },
      ]),
    );
  });

  it('supports partial customer ID search', () => {
    const match = buildProjectSearchMatch('CUS-00');

    expect(match?.$or).toEqual(
      expect.arrayContaining([{ 'customer.customerId': { $regex: 'CUS-00', $options: 'i' } }]),
    );
  });

  it('supports customer contact email search', () => {
    const match = buildProjectSearchMatch('contact@acme.com');

    expect(match?.$or).toEqual(
      expect.arrayContaining([
        { 'customer.primaryContactEmail': { $regex: 'contact@acme.com', $options: 'i' } },
      ]),
    );
  });

  it('returns null for no-result searches so callers can skip the match stage', () => {
    expect(buildProjectSearchMatch('')).toBeNull();
  });
});

describe('project listing pagination metadata', () => {
  it('supports large datasets with page and limit', () => {
    expect(buildPaginatedResult([], 240, 3, 50).meta).toEqual({
      page: 3,
      limit: 50,
      total: 240,
      totalPages: 5,
    });
  });
});
