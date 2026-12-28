import { RetryAttachments } from "../../../entities/attachment/ui/RetryAttachments";
import { uploadAdminProjectAttachment } from "../../../entities/project/api/projectApi";
import { FormEvent, useEffect, useState } from "react";

import type {
  ProjectDetails,
  ProjectMutationPayload,
} from "../../../entities/project/model/types";
import type { ProjectUser } from "../../../entities/user/model/types";
import { getProjectUserDirectory } from "../../../entities/user/api/projectUserApi";
import { normalizeCompetencyBlocks } from "../../../entities/competency/lib/competencyBlocks";
import {
  normalizeProjectPayload,
  ProjectFormFields,
  validateProjectForm,
} from "../../../entities/project/ui/ProjectFormFields";
import { FileInput } from "@prom/ui/FileInput";
import { Button } from "@prom/ui/Button";
import { editProjectWithFiles } from "../api/editProject";

function projectToForm(project: ProjectDetails): ProjectMutationPayload {
  return {
    title: project.title,
    short_description: project.short_description,
    description: project.description,
    goal: project.goal,
    expected_result: project.expected_result,
    project_type: project.project_type,
    priority: project.priority,
    status: project.status,
    start_date: project.start_date,
    end_date: project.end_date,
    responsible_user_id: project.responsible?.id ?? null,
    working_group_member_ids: project.members
      .filter((member) => member.member_role === "working_group_member")
      .map((member) => member.id),
    contact_email: project.contact_email,
    required_competencies: project.required_competencies,
    competency_blocks: normalizeCompetencyBlocks(
      project.competency_blocks,
      project.required_competencies,
    ),
    planned_tasks: project.planned_tasks,
  };
}

export function EditProjectForm({
  project,
  onSaved,
  onPartialSave,
}: {
  project: ProjectDetails;
  onPartialSave: () => void;
  onSaved: (project: ProjectDetails) => void;
}) {
  const [form, setForm] = useState<ProjectMutationPayload>(
    projectToForm(project),
  );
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
      const result = await editProjectWithFiles(
        project.id,
        normalizeProjectPayload(form),
        files,
      );
      if (result.failed.length) {
        setPartial(result);
        onPartialSave();
      } else onSaved(result.project);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Не удалось сохранить проект",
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
        onDone={() => onSaved(partial.project)}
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
        label="Добавить файлы к проекту"
        onChange={setFiles}
      />
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Сохраняем" : "Сохранить"}
      </Button>
    </form>
  );
}
