import { useLocation, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { getProject } from "../../../entities/project/api/projectApi";
import { getRespondedProjectIds } from "../../../entities/project-response/api/projectResponseApi";
import { useAuth } from "@prom/auth";
import { projectsQueryKeys } from "../../../api/queryKeys";
import { Header } from "@prom/layout";
import { ProjectDetails } from "../../../widgets/project-details/ui/ProjectDetails";
import { Button } from "@prom/ui/Button";
import { PageLayout } from "@prom/ui/PageLayout";
import { Spinner } from "@prom/ui/Spinner";

export function ProjectDetailsPage() {
  const client = useQueryClient();
  const { user, isAdmin } = useAuth();
  const { projectId } = useParams();
  const { state } = useLocation();
  const listPath =
    "/projects" +
    (typeof state?.listSearch === "string" && state.listSearch.startsWith("?")
      ? state.listSearch
      : "");
  const projectQuery = useQuery({
    queryKey: projectsQueryKeys.detail(projectId ?? "missing"),
    queryFn: ({ signal }) => getProject(projectId as string, signal),
    enabled: Boolean(projectId),
  });
  const project = projectQuery.data ?? null;
  const myResponsesQuery = useQuery({
    queryKey: ["my-responses", "project-ids", user?.id],
    queryFn: ({ signal }) => getRespondedProjectIds(signal),
    enabled: Boolean(user) && !isAdmin,
  });
  const hasActiveResponse = Boolean(
    projectId && myResponsesQuery.data?.has(projectId),
  );
  const error =
    projectQuery.error instanceof Error ? projectQuery.error.message : null;

  return (
    <>
      <Header />
      <PageLayout
        title={project?.title ?? "Проект"}
        backLink={{ to: listPath, label: "К витрине проектов" }}
      >
        {error && <p className="form-error">{error}</p>}
        {projectQuery.isLoading && <Spinner />}
        {!projectQuery.isLoading && project && (
          <ProjectDetails
            project={project}
            showResponseForm={
              !myResponsesQuery.isLoading && !myResponsesQuery.isError
            }
            hasActiveResponse={hasActiveResponse}
            onResponseSubmitted={() => {
              void client.invalidateQueries({
                queryKey: projectsQueryKeys.root,
              });
              void client.invalidateQueries({
                queryKey: ["my-responses"],
                refetchType: "none",
              });
            }}
          />
        )}
        {project && myResponsesQuery.isError && (
          <div role="alert">
            <p>Не удалось проверить ваши отклики.</p>
            <Button
              variant="secondary"
              onClick={() => void myResponsesQuery.refetch()}
            >
              Повторить
            </Button>
          </div>
        )}
        {!projectQuery.isLoading && !project && error && (
          <Button
            variant="secondary"
            onClick={() => void projectQuery.refetch()}
          >
            Повторить
          </Button>
        )}
      </PageLayout>
    </>
  );
}
