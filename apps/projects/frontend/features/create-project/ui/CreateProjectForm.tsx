import { RetryAttachments } from "../../../entities/attachment/ui/RetryAttachments";
import { uploadAdminProjectAttachment } from "../../../entities/project/api/projectApi";
import { FormEvent, useEffect, useState } from "react";

import type {
  ProjectDetails,
  ProjectMutationPayload,
} from "../../../entities/project/model/types";
import type { ProjectUser } from "../../../entities/user/model/types";
import { getProjectUserDirectory } from "../../../entities/user/api/projectUserApi";
import {
  emptyProjectForm,
  normalizeProjectPayload,
  ProjectFormFields,
  validateProjectForm,
} from "../../../entities/project/ui/ProjectFormFields";
import { FileInput } from "@prom/ui/FileInput";
import { Button } from "@prom/ui/Button";
import { createProjectWithFiles } from "../api/createProject";

export function CreateProjectForm({
  onCreated,
  onPartialSave,
}: {
  onPartialSave: () => void;
  onCreated: (project: ProjectDetails) => void;
}) {
  const [form, setForm] = useState<ProjectMutationPayload>(emptyProjectForm);
  const [partial, setPartial] = useState<{
    project: ProjectDetails;
    failed: File[];
  } | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [responsibleUsers, setResponsibleUsers] = useState<ProjectUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isUsersLoading, setIsUsersLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let ignore = false;
    async function loadUsers() {
      try {
        setIsUsersLoading(true);
        const users = await getProjectUserDirectory();
        if (!ignore) {
          setResponsibleUsers(users);
        }
      } catch (err) {
        if (!ignore) {
          setError(
            err instanceof Error
              ? err.message
              : "Не удалось загрузить список ответственных",
          );
        }
      } finally {
        if (!ignore) {
          setIsUsersLoading(false);
        }
      }
    }
    void loadUsers();
    return () => {
      ignore = true;
    };
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const validationError = validateProjectForm(form);
    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      const result = await createProjectWithFiles(
        normalizeProjectPayload(form),
        files,
      );
      if (result.failed.length) {
        setPartial(result);
        onPartialSave();
      } else onCreated(result.project);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Не удалось создать проект",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (partial)
    return (
      <RetryAttachments
        message="Проект сохранён"
        files={partial.failed}
        upload={(file) =>
          uploadAdminProjectAttachment(partial.project.id, file)
        }
        onDone={() => onCreated(partial.project)}
      />
    );
  return (
    <form className="form-panel" onSubmit={handleSubmit}>
      <ProjectFormFields
        form={form}
        setForm={setForm}
        responsibleUsers={responsibleUsers}
        isResponsibleUsersLoading={isUsersLoading}
      />
      <FileInput
        files={files}
        label="Прикрепить файлы к проекту"
        onChange={setFiles}
      />
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Создаём" : "Создать проект"}
      </Button>
    </form>
  );
}
