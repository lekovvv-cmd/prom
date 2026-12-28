import { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import type { ProjectListParams } from "../../../entities/project/model/types";

export function readProjectFilters(
  params: URLSearchParams,
  scope: "public" | "admin" | "mine" = "public",
): ProjectListParams {
  const statuses = [
    "active",
    "completed",
    "paused",
    ...(scope === "admin" ? ["draft"] : []),
    ...(scope === "mine" ? ["archived"] : []),
  ] as const;
  const sort = (
    [
      "created_at_desc",
      "created_at_asc",
      "priority_desc",
      "priority_asc",
    ] as const
  ).find((item) => item === params.get("sort"));
  const status = params.get("status");
  const page = Number(params.get("page"));
  const limit = 50;
  return {
    search: params.get("search") ?? "",
    status: statuses.some((item) => item === status)
      ? (status as ProjectListParams["status"])
      : "",
    project_type: params.get("project_type") === "strategic" ? "strategic" : "",
    competency: params.get("competency") ?? "",
    sort: sort ?? "created_at_desc",
    limit,
    offset:
      Number.isSafeInteger(page) && page > 1 && page < 1000000
        ? (page - 1) * limit
        : 0,
  };
}

export function useProjectFilters(
  scope: "public" | "admin" | "mine" = "public",
) {
  const { pathname } = useLocation();
  const [params, setParams] = useSearchParams();
  const filters = readProjectFilters(params, scope);
  // Keep the controlled input synchronous. Router navigations use transitions.
  const [search, setSearch] = useState(filters.search ?? "");
  useEffect(() => {
    if (search === filters.search) return;
    const timeout = window.setTimeout(
      () => {
        // A lazy route can leave the previous screen mounted briefly.
        if (window.location.pathname !== pathname) return;
        const next = new URLSearchParams(params);
        if (search) next.set("search", search);
        else next.delete("search");
        next.delete("page");
        setParams(next, { replace: true, preventScrollReset: true });
      },
      search ? 250 : 0,
    );
    return () => window.clearTimeout(timeout);
  }, [search, filters.search, params, setParams, pathname]);
  const archive = scope === "admin" && params.get("view") === "archive";

  function update(next: ProjectListParams, view = archive, page = 1) {
    if (window.location.pathname !== pathname) return;
    setSearch(next.search ?? "");
    const query = new URLSearchParams();
    if (view) query.set("view", "archive");
    for (const key of [
      "search",
      "status",
      "project_type",
      "competency",
      "sort",
    ] as const) {
      const value = next[key];
      if (value && (key !== "sort" || value !== "created_at_desc"))
        query.set(key, value);
    }
    if (page > 1) query.set("page", String(page));
    setParams(query, { replace: true, preventScrollReset: true });
  }
  return {
    filters: { ...filters, search },
    request: { ...filters, search: filters.search?.trim() },
    archive,
    setFilters: (next: ProjectListParams) => {
      if (next.search !== undefined && next.search !== search)
        setSearch(next.search);
      else update(next);
    },
    resetList: () => update({}, false),
    setArchive: (next: boolean) => update({ ...filters, search }, next),
    setPage: (page: number) => {
      update(filters, archive, page);
      window.scrollTo(0, 0);
    },
  };
}

const plural = new Intl.PluralRules("ru");
export function projectCountLabel(count: number) {
  switch (plural.select(count)) {
    case "one":
      return "проект";
    case "few":
      return "проекта";
    default:
      return "проектов";
  }
}
