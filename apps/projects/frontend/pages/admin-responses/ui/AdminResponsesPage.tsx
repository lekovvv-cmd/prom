import { useQuery } from "@tanstack/react-query";
import { useDelayedSearch } from "../../../api/useDelayedSearch";
import { Pagination } from "@prom/ui/Pagination";
import { Button } from "@prom/ui/Button";
import { useMemo, useState } from "react";

import { getAdminProjects } from "../../../entities/project/api/projectApi";
import type { Project } from "../../../entities/project/model/types";
import { getAdminResponses } from "../../../entities/project-response/api/projectResponseApi";
import type { ProjectResponseStatus } from "../../../entities/project-response/model/types";
import { AdminResponsesTable } from "../../../widgets/admin-responses-table/ui/AdminResponsesTable";
import { Header } from "@prom/layout";
import { Input } from "@prom/ui/Input";
import { PageLayout } from "@prom/ui/PageLayout";
import { SearchableSelect } from "@prom/ui/SearchableSelect";
import { Select } from "@prom/ui/Select";
import { Spinner } from "@prom/ui/Spinner";

export function AdminResponsesPage() {
  const [projectId, setProjectId] = useState("");
  const [projectSearch, setProjectSearch] = useState("");
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [status, setStatus] = useState<ProjectResponseStatus | "">("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const limit = 50;
  const request = {
    project_id: projectId,
    status,
    search: useDelayedSearch(search).trim(),
    limit,
    offset: (page - 1) * limit,
  };
  const query = useQuery({
    queryKey: ["projects", "admin-responses", request],
    queryFn: ({ signal }) => getAdminResponses(request, signal),
    staleTime: 0,
  });
  const projectTerm = useDelayedSearch(projectSearch).trim();
  const optionsQuery = useQuery({
    queryKey: ["projects", "admin-options", projectTerm],
    queryFn: async ({ signal }) => {
      const [current, archived] = await Promise.all([
        getAdminProjects({ search: projectTerm, limit: 100 }, signal),
        getAdminProjects(
          { search: projectTerm, status: "archived", limit: 100 },
          signal,
        ),
      ]);
      return [...current.items, ...archived.items];
    },
  });
  const projects = optionsQuery.data ?? [];
  const total = query.data?.total ?? 0;

  const projectOptions = useMemo(() => {
    const options = projects.map((project) => ({
      value: project.id,
      label: project.title,
    }));
    if (
      selectedProject &&
      !options.some((option) => option.value === selectedProject.id)
    ) {
      options.unshift({
        value: selectedProject.id,
        label: selectedProject.title,
      });
    }
    return options;
  }, [projects, selectedProject]);

  function handleProjectChange(nextProjectId: string) {
    setPage(1);
    setProjectId(nextProjectId);
    if (!nextProjectId) {
      setSelectedProject(null);
      return;
    }

    const nextProject =
      projects.find((project) => project.id === nextProjectId) ??
      selectedProject;
    setSelectedProject(nextProject?.id === nextProjectId ? nextProject : null);
  }

  return (
    <>
      <Header />
      <PageLayout title="Очередь откликов">
        <div className="filters">
          <Input
            label="Поиск"
            name="search"
            value={search}
            type="search"
            onChange={(event) => {
              setPage(1);
              setSearch(event.target.value);
            }}
            placeholder="ФИО или email"
          />
          <SearchableSelect
            label="Проект"
            name="project_id"
            value={projectId}
            options={projectOptions}
            isLoading={optionsQuery.isFetching}
            placeholder="Проект не выбран"
            searchPlaceholder="Название проекта"
            emptyText="Проекты не найдены"
            clearLabel="Сбросить фильтр по проекту"
            onChange={handleProjectChange}
            onSearchChange={setProjectSearch}
          />
          <Select
            label="Статус"
            name="status"
            value={status}
            isClearable
            clearLabel="Сбросить фильтр по статусу"
            onClear={() => {
              setPage(1);
              setStatus("");
            }}
            onChange={(event) => {
              setPage(1);
              setStatus(event.target.value as ProjectResponseStatus | "");
            }}
          >
            <option value="">Все статусы</option>
            <option value="new">Новый</option>
            <option value="viewed">Просмотрен</option>
            <option value="contacted">Связались</option>
            <option value="accepted">Принят</option>
            <option value="rejected">Отклонён</option>
            <option value="cancelled">Отозван</option>
          </Select>
        </div>
        {optionsQuery.isError && (
          <p className="form-error" role="alert">
            Не удалось загрузить список проектов.{" "}
            <button onClick={() => void optionsQuery.refetch()}>
              Повторить
            </button>
          </p>
        )}
        {query.isError ? (
          <div role="alert">
            <p>Не удалось загрузить отклики</p>
            <Button variant="secondary" onClick={() => void query.refetch()}>
              Повторить
            </Button>
          </div>
        ) : query.isLoading ? (
          <Spinner />
        ) : !total && (request.search || status || projectId) ? (
          <div className="empty-state">
            <h2>Отклики не найдены</h2>
            <Button
              variant="secondary"
              onClick={() => {
                handleProjectChange("");
                setSearch("");
                setStatus("");
                setProjectSearch("");
              }}
            >
              Сбросить фильтры
            </Button>
          </div>
        ) : (
          <AdminResponsesTable
            responses={query.data?.items ?? []}
            onUpdated={() => void query.refetch()}
          />
        )}
        {(total > limit || page > 1) && (
          <Pagination
            page={page}
            pageCount={Math.ceil(total / limit)}
            onPageChange={(next) => {
              setPage(next);
              window.scrollTo(0, 0);
            }}
          />
        )}
      </PageLayout>
    </>
  );
}
