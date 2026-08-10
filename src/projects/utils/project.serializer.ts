import { ProjectDocument } from '../schemas/project.schema';

export function serializeProject(project: ProjectDocument | Record<string, unknown>) {
  const obj =
    typeof (project as ProjectDocument).toObject === 'function'
      ? (project as ProjectDocument).toObject()
      : { ...(project as Record<string, unknown>) };

  return {
    projectId: obj.projectId,
    name: obj.name,
    customerId: obj.customerId?.toString?.() ?? obj.customerId,
    description: obj.description,
    startDate: obj.startDate,
    endDate: obj.endDate ?? null,
    maxHours: obj.maxHours,
    progressPercentage: obj.progressPercentage,
    label: obj.label,
    status: obj.status,
  };
}
