import {
  useProjectFilters,
  projectCountLabel,
} from "../../../features/filter-projects/model/useProjectFilters";
import { Pagination } from "@prom/ui/Pagination";
import { Button } from "@prom/ui/Button";
import { useQuery } from "@tanstack/react-query";

import { getMyProjects } from "../../../entities/project/api/projectApi";
import type {
  ProjectListParams,
  ProjectStatus,
} from "../../../entities/project/model/types";
import { projectsQueryKeys } from "../../../api/queryKeys";
import { ProjectCard } from "../../../entities/project/ui/ProjectCard";
import { Header } from "@prom/layout";
import { EmptyState } from "@prom/ui/EmptyState";
import { Input } from "@prom/ui/Input";
import { PageLayout } from "@prom/ui/PageLayout";
import { Select } from "@prom/ui/Select";
import { Spinner } from "@prom/ui/Spinner";

export function MyProjectsPage() {
  const { filters, request, setFilters, setPage } = useProjectFilters("mine");
  const limit = request.limit ?? 50;
  const projectsQuery = useQuery({
    queryKey: projectsQueryKeys.myList(request),
    queryFn: ({ signal }) => getMyProjects(request, signal),
  });
  const projects = projectsQuery.data?.items ?? [];
  const total = projectsQuery.data?.total ?? 0;
  const error =
    projectsQuery.error instanceof Error ? projectsQuery.error.message : null;

  function updateFilter(nextFilters: Partial<ProjectListParams>) {
    setFilters({ ...filters, ...nextFilters });
  }

  return (
    <>
      <Header />
      <PageLayout title="Мои проекты">
        <div className="filters my-projects-filters">
          <Input
            label="Поиск"
            name="search"
            type="search"
            value={filters.search ?? ""}
            onChange={(event) => updateFilter({ search: event.target.value })}
            placeholder="Название проекта"
          />
          <Select
            label="Статус"
            name="status"
            value={filters.status ?? ""}
            isClearable
            clearLabel="Сбросить фильтр по статусу"
            onClear={() => updateFilter({ status: "" })}
            onChange={(event) =>
              updateFilter({ status: event.target.value as ProjectStatus | "" })
            }
          >
            <option value="">Все статусы</option>
            <option value="active">Активен</option>
            <option value="paused">Пауза</option>
            <option value="completed">Завершён</option>
            <option value="archived">Архив</option>
          </Select>
          <Select
            label="Сортировка"
            name="sort"
            value={filters.sort ?? "created_at_desc"}
            onChange={(event) =>
              updateFilter({
                sort: event.target.value as ProjectListParams["sort"],
              })
            }
          >
            <option value="created_at_desc">Новые сначала</option>
            <option value="created_at_asc">Старые сначала</option>
            <option value="priority_desc">Высокий приоритет</option>
            <option value="priority_asc">Низкий приоритет</option>
          </Select>
        </div>
        {error ? (
          <div role="alert">
            <p className="form-error">{error}</p>
            <Button
              variant="secondary"
              onClick={() => void projectsQuery.refetch()}
            >
              Повторить
            </Button>
          </div>
        ) : projectsQuery.isLoading ? (
          <Spinner />
        ) : projects.length === 0 ? (
          <EmptyState
            title={
              filters.search || filters.status
                ? "Проекты не найдены"
                : "Проектов пока нет"
            }
          />
        ) : (
          <section className="project-stream my-projects-stream">
            <div className="stream-toolbar">
              <div>
                <strong>{total}</strong>
                <span>{projectCountLabel(total)}</span>
              </div>
            </div>
            <div className="project-list">
              {projects.map((project) => (
                <ProjectCard
                  detailsPath={`/my/projects/${project.id}`}
                  key={project.id}
                  project={project}
                />
              ))}
            </div>
          </section>
        )}
        {(total > limit || request.offset !== 0) && (
          <Pagination
            page={1 + (request.offset ?? 0) / limit}
            pageCount={Math.ceil(total / limit)}
            onPageChange={setPage}
          />
        )}
      </PageLayout>
    </>
  );
}
