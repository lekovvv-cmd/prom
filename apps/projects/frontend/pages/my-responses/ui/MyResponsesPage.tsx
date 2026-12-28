import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pagination } from "@prom/ui/Pagination";
import { Button } from "@prom/ui/Button";
import { getMyResponses } from "../../../entities/project-response/api/projectResponseApi";

import { Header } from "@prom/layout";
import { MyResponsesTable } from "../../../widgets/my-responses-table/ui/MyResponsesTable";
import { PageLayout } from "@prom/ui/PageLayout";
import { Spinner } from "@prom/ui/Spinner";

export function MyResponsesPage() {
  const [page, setPage] = useState(1);
  const limit = 50;
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["my-responses", "list", page],
    queryFn: () => getMyResponses({ limit, offset: (page - 1) * limit }),
    staleTime: 0,
  });
  const total = query.data?.total ?? 0;
  function refresh() {
    void client.invalidateQueries({ queryKey: ["my-responses"] });
    void client.invalidateQueries({ queryKey: ["projects"] });
  }
  return (
    <>
      <Header />
      <PageLayout title="Мои отклики">
        {query.isLoading ? (
          <Spinner />
        ) : query.isError ? (
          <div role="alert">
            <p>Не удалось загрузить отклики</p>
            <Button variant="secondary" onClick={refresh}>
              Повторить
            </Button>
          </div>
        ) : (
          <MyResponsesTable
            responses={query.data?.items ?? []}
            onUpdated={refresh}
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
