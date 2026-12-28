import { matchModule } from "@prom/platform-contracts";
import { describe, expect, it } from "vitest";

import { getPlatformModuleForPath } from "./registry";

describe("getPlatformModuleForPath", () => {
  it.each([
    ["/projects", "projects"],
    ["/projects/example", "projects"],
    ["/my/projects", "projects"],
    ["/admin/stats", "projects"],
  ])("maps %s to the owning module", (pathname, moduleId) => {
    expect(getPlatformModuleForPath(pathname)?.id).toBe(moduleId);
  });

  it("uses segment boundaries and rejects unknown paths", () => {
    expect(getPlatformModuleForPath("/projectsmith")).toBeUndefined();
    expect(getPlatformModuleForPath("/unknown")).toBeUndefined();
  });

  it("prefers the most specific manifest prefix", () => {
    const broad = { routePrefixes: ["/admin"] },
      nested = { routePrefixes: ["/admin/review"] };
    expect(matchModule([broad, nested], "/admin/review/item")).toBe(nested);
  });
});
