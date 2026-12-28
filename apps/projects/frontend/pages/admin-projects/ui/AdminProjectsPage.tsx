import { Pagination } from "@prom/ui/Pagination";
import { useProjectFilters } from "../../../features/filter-projects/model/useProjectFilters";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import {
  getAdminProject,
  getAdminProjects,
} from "../../../entities/project/api/projectApi";
import type {
  Project,
  ProjectDetails,
  ProjectListParams,
} from "../../../entities/project/model/types";
import { CreateProjectForm } from "../../../features/create-project/ui/CreateProjectForm";
import { EditProjectForm } from "../../../features/edit-project/ui/EditProjectForm";
import { ProjectFilters } from "../../../features/filter-projects/ui/ProjectFilters";
import { AdminProjectsTable } from "../../../widgets/admin-projects-table/ui/AdminProjectsTable";
import { projectsQueryKeys } from "../../../api/queryKeys";
import { Header } from "@prom/layout";
import { Button } from "@prom/ui/Button";
import { Modal } from "@prom/ui/Modal";
import { PageLayout } from "@prom/ui/PageLayout";
import { Spinner } from "@prom/ui/Spinner";

export type AdminProjectsView = "current" | "archive";

export function getAdminProjectListParams(
  view: AdminProjectsView,
  filters: ProjectListParams,
): ProjectListParams {
  if (view === "archive") {
    return { ...filters, status: "archived" };
  }

  if (filters.status === "archived") {
    return { ...filters, status: "" };
  }

  return filters;
}

export function AdminProjectsPage() {
  const queryClient = useQueryClient();
  const {
    filters,
    request,
    setFilters,
    archive,
    setArchive,
    resetList,
    setPage,
  } = useProjectFilters("admin");
  const view = archive ? "archive" : "current";
  const limit = request.limit ?? 50;
  const active = getAdminProjectListParams(view, request);
  const other = getAdminProjectListParams(archive ? "current" : "archive", {
    ...request,
    limit: 1,
    offset: 0,
  });
  const list = useQuery({
    queryKey: ["projects", "admin", active],
    queryFn: ({ signal }) => getAdminProjects(active, signal),
    staleTime: 0,
  });
  const counter = useQuery({
    queryKey: ["projects", "admin", other],
    queryFn: ({ signal }) => getAdminProjects(other, signal),
    staleTime: 0,
  });
  const currentTotal = archive ? counter.data?.total : list.data?.total;
  const archivedTotal = archive ? list.data?.total : counter.data?.total;
  const total = list.data?.total ?? 0;
  const filtered = Boolean(
    request.search ||
    request.project_type ||
    request.competency ||
    (!archive && request.status),
  );
  const [editingProject, setEditingProject] = useState<ProjectDetails | null>(
    null,
  );
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  function loadProjects() {
    setError(null);
    void queryClient.invalidateQueries({ queryKey: projectsQueryKeys.root });
  }

  async function openEdit(project: Project) {
    try {
      const details = await getAdminProject(project.id);
      setEditingProject(details);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Не удалось открыть проект",
      );
    }
  }

  return (
    <>
      <Header />
      <PageLayout
        title="Управление проектами"
        actions={
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus size={18} />
            Создать проект
          </Button>
        }
      >
        <div className="view-tabs" role="tablist" aria-label="Раздел проектов">
          <Button
            aria-selected={view === "current"}
            onClick={() => setArchive(false)}
            role="tab"
            type="button"
            variant={view === "current" ? "primary" : "secondary"}
          >
            Текущие <span>{currentTotal ?? "…"}</span>
          </Button>
          <Button
            aria-selected={view === "archive"}
            onClick={() => setArchive(true)}
            role="tab"
            type="button"
            variant={view === "archive" ? "primary" : "secondary"}
          >
            Архив <span>{archivedTotal ?? "…"}</span>
          </Button>
        </div>
        <ProjectFilters
          value={filters}
          onChange={setFilters}
          includeDraft
          hideStatus={view === "archive"}
        />
        {error && <p className="form-error">{error}</p>}
        {list.isError ? (
          <div role="alert" className="empty-state">
            <p>Не удалось загрузить проекты</p>
            <Button variant="secondary" onClick={loadProjects}>
              Повторить
            </Button>
          </div>
        ) : list.isLoading ? (
          <Spinner />
        ) : (
          <AdminProjectsTable
            projects={list.data?.items ?? []}
            onEdit={openEdit}
            onArchived={loadProjects}
            isArchiveView={view === "archive"}
            emptyTitle={
              filtered
                ? "Проекты не найдены"
                : view === "archive"
                  ? "Архив пуст"
                  : "Проектов пока нет"
            }
            emptyText={
              filtered
                ? "Измените запрос или сбросьте фильтры."
                : view === "archive"
                  ? "Архивированные проекты появятся здесь после нажатия кнопки «Архив»."
                  : "Создайте первый проект для витрины."
            }
          />
        )}
        {(total > limit || request.offset !== 0) && (
          <Pagination
            page={1 + (request.offset ?? 0) / limit}
            pageCount={Math.ceil(total / limit)}
            onPageChange={setPage}
          />
        )}
      </PageLayout>

      {isCreateOpen && (
        <Modal title="Создать проект" onClose={() => setIsCreateOpen(false)}>
          <CreateProjectForm
            onPartialSave={loadProjects}
            onCreated={() => {
              setIsCreateOpen(false);
              resetList();
              void loadProjects();
            }}
          />
        </Modal>
      )}

      {editingProject && (
        <Modal
          title="Редактировать проект"
          onClose={() => setEditingProject(null)}
        >
          <EditProjectForm
            onPartialSave={loadProjects}
            project={editingProject}
            onSaved={() => {
              setEditingProject(null);
              void loadProjects();
            }}
          />
        </Modal>
      )}
    </>
  );
}
