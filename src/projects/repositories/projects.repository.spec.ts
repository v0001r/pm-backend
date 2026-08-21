import { Types } from 'mongoose';
import { ProjectsRepository } from './projects.repository';

describe('ProjectsRepository.existsByName', () => {
  let exists: jest.Mock;
  let repository: ProjectsRepository;

  beforeEach(() => {
    exists = jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(true) });
    const projectModel = { exists } as never;
    repository = new ProjectsRepository(projectModel);
  });

  it('trims the project name before matching', async () => {
    await repository.existsByName('  Project Alpha  ');
    expect(exists).toHaveBeenCalledWith({
      name: 'Project Alpha',
      isDeleted: false,
    });
  });

  it('matches active projects only', async () => {
    await repository.existsByName('Project Alpha');
    expect(exists).toHaveBeenCalledWith({
      name: 'Project Alpha',
      isDeleted: false,
    });
  });

  it('excludes the given project id on updates', async () => {
    const id = new Types.ObjectId().toString();
    await repository.existsByName('Project Alpha', id);
    expect(exists).toHaveBeenCalledWith({
      name: 'Project Alpha',
      isDeleted: false,
      _id: { $ne: new Types.ObjectId(id) },
    });
  });

  it('does not exclude a project when no id is provided', async () => {
    await repository.existsByName('Project Alpha');
    expect(exists).not.toHaveBeenCalledWith(
      expect.objectContaining({ _id: expect.anything() }),
    );
  });

  it('resolves the exists query', async () => {
    await expect(repository.existsByName('Project Alpha')).resolves.toBe(true);
    expect(exists().exec).toHaveBeenCalled();
  });
});
