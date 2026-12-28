import { uploadFiles } from "../../../entities/attachment/lib/uploadFiles";
import {
  createAdminProject,
  uploadAdminProjectAttachment,
} from "../../../entities/project/api/projectApi";
import type { ProjectMutationPayload } from "../../../entities/project/model/types";

export async function createProjectWithFiles(
  payload: ProjectMutationPayload,
  files: File[],
) {
  const project = await createAdminProject(payload);
  const failed = await uploadFiles(files, (file) =>
    uploadAdminProjectAttachment(project.id, file),
  );
  return { project, failed };
}
