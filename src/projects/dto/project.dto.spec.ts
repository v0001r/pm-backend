import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ProjectStatus } from '../../common/enums';
import { CreateProjectDto, UpdateProjectDto } from './project.dto';

const VALID_CREATE_BASE = {
  name: 'Website Redesign',
  customerId: '507f1f77bcf86cd799439011',
  startDate: '2026-01-15',
  maxHours: 200,
  status: ProjectStatus.OPEN,
};

async function validateDto<T extends object>(cls: new () => T, payload: Partial<T>) {
  const dto = plainToInstance(cls, payload);
  return validate(dto);
}

function nameErrors(errors: Array<{ property: string }>) {
  return errors.filter((error) => error.property === 'name');
}

describe('CreateProjectDto project name validation', () => {
  it('accepts a valid project name', async () => {
    const errors = await validateDto(CreateProjectDto, VALID_CREATE_BASE);
    expect(nameErrors(errors)).toHaveLength(0);
  });

  it('accepts leading and trailing whitespace by trimming it', async () => {
    const errors = await validateDto(CreateProjectDto, {
      ...VALID_CREATE_BASE,
      name: '  Website Redesign  ',
    });
    expect(nameErrors(errors)).toHaveLength(0);
  });

  it('rejects empty project names', async () => {
    const errors = await validateDto(CreateProjectDto, {
      ...VALID_CREATE_BASE,
      name: '',
    });
    expect(nameErrors(errors).length).toBeGreaterThan(0);
  });

  it('rejects whitespace-only project names', async () => {
    const errors = await validateDto(CreateProjectDto, {
      ...VALID_CREATE_BASE,
      name: '   ',
    });
    expect(nameErrors(errors).length).toBeGreaterThan(0);
  });

  it('rejects project names with consecutive spaces', async () => {
    const errors = await validateDto(CreateProjectDto, {
      ...VALID_CREATE_BASE,
      name: 'Website  Redesign',
    });
    expect(nameErrors(errors).length).toBeGreaterThan(0);
  });

  it('accepts a project name at the max length boundary', async () => {
    const errors = await validateDto(CreateProjectDto, {
      ...VALID_CREATE_BASE,
      name: 'A'.repeat(120),
    });
    expect(nameErrors(errors)).toHaveLength(0);
  });

  it('rejects a project name exceeding the max length', async () => {
    const errors = await validateDto(CreateProjectDto, {
      ...VALID_CREATE_BASE,
      name: 'A'.repeat(121),
    });
    expect(nameErrors(errors).length).toBeGreaterThan(0);
  });

  it('rejects negative maximum hours', async () => {
    const errors = await validateDto(CreateProjectDto, {
      ...VALID_CREATE_BASE,
      maxHours: -5,
    });

    expect(errors.some((error) => error.property === 'maxHours')).toBe(true);
  });

  it('rejects zero maximum hours', async () => {
    const errors = await validateDto(CreateProjectDto, {
      ...VALID_CREATE_BASE,
      maxHours: 0,
    });

    expect(errors.some((error) => error.property === 'maxHours')).toBe(true);
  });

  it('accepts whole-number maximum hours', async () => {
    const errors = await validateDto(CreateProjectDto, {
      ...VALID_CREATE_BASE,
      maxHours: 200,
    });

    expect(errors.some((error) => error.property === 'maxHours')).toBe(false);
  });

  it('rejects decimal maximum hours', async () => {
    const errors = await validateDto(CreateProjectDto, {
      ...VALID_CREATE_BASE,
      maxHours: 200.5,
    });

    expect(errors.some((error) => error.property === 'maxHours')).toBe(true);
  });
});

describe('UpdateProjectDto project name validation', () => {
  it('accepts a valid project name', async () => {
    const errors = await validateDto(UpdateProjectDto, { name: 'Website Redesign' });
    expect(nameErrors(errors)).toHaveLength(0);
  });

  it('allows omitting the name on edit', async () => {
    const errors = await validateDto(UpdateProjectDto, {});
    expect(nameErrors(errors)).toHaveLength(0);
  });

  it('rejects whitespace-only project names on edit', async () => {
    const errors = await validateDto(UpdateProjectDto, { name: '   ' });
    expect(nameErrors(errors).length).toBeGreaterThan(0);
  });

  it('rejects project names with consecutive spaces on edit', async () => {
    const errors = await validateDto(UpdateProjectDto, { name: 'Website  Redesign' });
    expect(nameErrors(errors).length).toBeGreaterThan(0);
  });

  it('rejects a project name exceeding the max length on edit', async () => {
    const errors = await validateDto(UpdateProjectDto, { name: 'A'.repeat(121) });
    expect(nameErrors(errors).length).toBeGreaterThan(0);
  });

  it('rejects decimal maximum hours on edit', async () => {
    const errors = await validateDto(UpdateProjectDto, { maxHours: 200.5 });
    expect(errors.some((error) => error.property === 'maxHours')).toBe(true);
  });

  it('accepts whole-number maximum hours on edit', async () => {
    const errors = await validateDto(UpdateProjectDto, { maxHours: 200 });
    expect(errors.some((error) => error.property === 'maxHours')).toBe(false);
  });
});