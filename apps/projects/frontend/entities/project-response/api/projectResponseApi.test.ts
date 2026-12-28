import { expect, it, vi } from "vitest";
import { apiClient } from "@prom/api-client";
import { getRespondedProjectIds } from "./projectResponseApi";

vi.mock("@prom/api-client", () => ({ apiClient: { request: vi.fn() } }));

it("checks earlier pages for responses without counting withdrawn ones", async () => {
  const request = vi.mocked(apiClient.request);
  request
    .mockResolvedValueOnce({
      items: Array.from({ length: 100 }, () => ({
        project_id: "recent",
        status: "cancelled",
      })),
      total: 101,
    })
    .mockResolvedValueOnce({
      items: [{ project_id: "older", status: "accepted" }],
      total: 101,
    });
  const signal = new AbortController().signal;
  expect(await getRespondedProjectIds(signal)).toEqual(new Set(["older"]));
  expect(request).toHaveBeenLastCalledWith(
    "/me/responses?limit=100&offset=100",
    { signal },
  );
});
