import {
  useProjectFilters,
  projectCountLabel,
} from "../../../features/filter-projects/model/useProjectFilters";
import { Pagination } from "@prom/ui/Pagination";
import { Button } from "@prom/ui/Button";
import { useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useAuth } from "@prom/auth";
import type { ProjectRecommendation } from "../../../entities/project/model/types";
import {
  getProjectRecommendations,
  getProjects,
} from "../../../entities/project/api/projectApi";
import { projectsQueryKeys } from "../../../api/queryKeys";
import { ProjectFilters } from "../../../features/filter-projects/ui/ProjectFilters";
import { Header } from "@prom/layout";
import { ProjectCardList } from "../../../widgets/project-card-list/ui/ProjectCardList";
import { PageLayout } from "@prom/ui/PageLayout";
import { Spinner } from "@prom/ui/Spinner";

export function ProjectsListPage() {
  const { user, isAdmin, isAuthenticated } = useAuth();
  const { filters, request, setFilters, setPage } = useProjectFilters();
  const projectsQuery = useQuery({
    queryKey: projectsQueryKeys.list(request),
    queryFn: ({ signal }) => getProjects(request, signal),
    placeholderData: keepPreviousData,
  });
  const recommendationQuery = useQuery({
    queryKey: ["projects", "recommendations", user?.id],
    queryFn: ({ signal }) => getProjectRecommendations(5, signal),
    enabled: isAuthenticated && !isAdmin,
  });
  const projects = projectsQuery.data?.items ?? [];
  const recommendations = recommendationQuery.data ?? [];
  const total = projectsQuery.data?.total ?? 0;
  const error = projectsQuery.error;
  const limit = request.limit ?? 50;

  const visibleRecommendations = useMemo(() => {
    const projectIds = new Set(projects.map((project) => project.id));
    return recommendations.filter((item) => projectIds.has(item.project.id));
  }, [projects, recommendations]);

  return (
    <>
      <Header />
      <PageLayout title="Витрина проектов">
        <div className="showcase-layout">
          <aside className="filter-rail" aria-label="Фильтры проектов">
            <ProjectFilters value={filters} onChange={setFilters} />
          </aside>

          <section className="project-stream" aria-label="Список проектов">
            {projectsQuery.data && (
              <div className="stream-toolbar" role="status">
                <div>
                  <strong>{total}</strong>
                  <span>{projectCountLabel(total)}</span>
                </div>
                {projectsQuery.isPlaceholderData && <span>Обновляем…</span>}
              </div>
            )}
            {visibleRecommendations.length > 0 && (
              <ProjectRecommendations
                recommendations={visibleRecommendations}
              />
            )}
            {error ? (
              <div role="alert" className="empty-state">
                <p>Не удалось загрузить проекты</p>
                <Button
                  variant="secondary"
                  onClick={() => void projectsQuery.refetch()}
                >
                  Повторить
                </Button>
              </div>
            ) : projectsQuery.isLoading ? (
              <Spinner />
            ) : (
              <ProjectCardList projects={projects} />
            )}
            {(total > limit || request.offset !== 0) && !error && (
              <Pagination
                page={1 + (request.offset ?? 0) / limit}
                pageCount={Math.ceil(total / limit)}
                onPageChange={setPage}
              />
            )}
          </section>
        </div>
      </PageLayout>
    </>
  );
}

function ProjectRecommendations({
  recommendations,
}: {
  recommendations: ProjectRecommendation[];
}) {
  const { search } = useLocation();
  return (
    <section className="recommendation-panel" aria-label="Рекомендуем вам">
      <div className="section-heading">
        <h2>Рекомендуем вам</h2>
      </div>
      <div className="recommendation-list">
        {recommendations.map((recommendation) => {
          const matchCount =
            recommendation.matched_competencies.length +
            recommendation.matched_blocks.length +
            recommendation.matched_profile_terms.length;
          return (
            <Link
              className="recommendation-card"
              to={`/projects/${recommendation.project.id}`}
              state={{ listSearch: search }}
              key={recommendation.project.id}
            >
              <span className="summary-kicker">
                Совпадение по вашему профилю
              </span>
              <strong>{recommendation.project.title}</strong>
              {recommendation.matched_competencies.length > 0 && (
                <span className="recommendation-reason">
                  Совпадают компетенции:{" "}
                  {recommendation.matched_competencies.slice(0, 4).join(", ")}
                </span>
              )}
              {recommendation.matched_blocks.length > 0 && (
                <span className="recommendation-reason">
                  Направления:{" "}
                  {recommendation.matched_blocks.slice(0, 3).join(", ")}
                </span>
              )}
              <span className="recommendation-score">
                {matchCount} совпадений по профилю
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
