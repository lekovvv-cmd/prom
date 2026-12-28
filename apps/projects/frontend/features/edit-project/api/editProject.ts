import { uploadFiles } from "../../../entities/attachment/lib/uploadFiles";
import {
  updateAdminProject,
  uploadAdminProjectAttachment,
} from "../../../entities/project/api/projectApi";
import type { ProjectMutationPayload } from "../../../entities/project/model/types";

export async function editProjectWithFiles(
  projectId: string,
  payload: Partial<ProjectMutationPayload>,
  files: File[],
) {
  const project = await updateAdminProject(projectId, payload);
  const failed = await uploadFiles(files, (file) =>
    uploadAdminProjectAttachment(project.id, file),
  );
  return { project, failed };
}
