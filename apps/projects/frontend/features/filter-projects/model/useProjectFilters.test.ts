import { describe, it, expect } from "vitest";
import { readProjectFilters, projectCountLabel } from "./useProjectFilters";

describe("project lists", () => {
  it("only sends supported parameters and keeps drafts private", () => {
    const params = new URLSearchParams(
      "search=test&status=draft&project_type=x&sort=invalid&page=-1",
    );
    expect(readProjectFilters(params)).toMatchObject({
      search: "test",
      status: "",
      project_type: "",
      offset: 0,
      sort: "created_at_desc",
    });
    params.set("page", "3");
    expect(readProjectFilters(params, "admin")).toMatchObject({
      status: "draft",
      offset: 100,
    });
  });
  it("uses the correct Russian noun form", () => {
    expect([1, 2, 5, 11, 21, 24].map(projectCountLabel)).toEqual([
      "проект",
      "проекта",
      "проектов",
      "проектов",
      "проект",
      "проекта",
    ]);
  });
});
