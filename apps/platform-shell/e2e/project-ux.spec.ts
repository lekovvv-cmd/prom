import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, loginAs, watchPage } from "./helpers";

test("search survives opening a card and does not reload recommendations", async ({
  page,
}) => {
  const diagnostics = watchPage(page);
  await loginAs(page, "Сотрудник", "/projects");
  await expect(page.locator(".project-card").first()).toBeVisible();
  let requests = 0;
  let recommendations = 0;
  page.on("request", (request) => {
    const route = new URL(request.url());
    if (route.pathname === "/api/projects/v1/projects") requests++;
    if (route.pathname === "/api/projects/v1/projects/recommendations")
      recommendations++;
  });
  const input = page.getByLabel("Поиск", { exact: true });
  await input.pressSequentially("Настав");
  await expect(input).toHaveValue("Настав");
  await expect(page.locator(".project-card")).toHaveCount(1);
  expect(requests).toBe(1);
  expect(recommendations).toBe(0);
  await page.locator(".project-card-main").click();
  await expect(
    page.getByRole("heading", {
      name: "Наставничество для новых преподавателей",
    }),
  ).toHaveCount(1);
  await page.getByRole("link", { name: "К витрине проектов" }).click();
  await expect(input).toHaveValue("Настав");
  await page.getByRole("button", { name: "Сбросить всё" }).click();
  await expect(input).toHaveValue("");
  await expect(page.locator(".project-card").nth(1)).toBeVisible();
  diagnostics.assertClean();
});

test("mobile tables expose actions and counts without panning", async ({
  page,
}) => {
  const diagnostics = watchPage(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await loginAs(page, "Администратор платформы", "/admin/projects");
  const profile = page.locator(".user-chip-link");
  await expect(profile).toHaveCSS("width", "44px");
  await expect(profile.locator("svg")).toHaveCSS("width", "36px");
  await expect(profile.locator("svg")).toHaveCSS("height", "36px");
  const open = page.getByRole("link", { name: "Открыть", exact: true }).first();
  await expect(open).toBeInViewport();
  await open.click();
  const panel = page.locator(".project-tasks-panel");
  const addTask = panel.getByRole("button", { name: "Добавить задачу" });
  await expect(addTask).toBeVisible();
  for (const width of [360, 820, 1181, 1280, 1366, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await addTask.click({ trial: true });
    expect(
      await panel.evaluate((node) => node.scrollWidth - node.clientWidth),
    ).toBeLessThanOrEqual(1);
  }
  await page.setViewportSize({ width: 360, height: 800 });
  await page
    .getByRole("link", { name: "Подбор сотрудников", exact: true })
    .click();
  await expect(page.locator("#candidates")).toBeInViewport();
  await expectNoHorizontalOverflow(page);
  for (const path of ["/admin/projects", "/admin/responses", "/admin/stats"]) {
    await page.goto(path);
    await expect(page.locator("tbody tr").first()).toBeVisible();
    for (const width of [360, 390, 820]) {
      await page.setViewportSize({ width, height: 800 });
      await expectNoHorizontalOverflow(page);
      expect(
        await page
          .locator(".table-wrap")
          .evaluateAll((tables) =>
            tables.every((table) => table.scrollWidth <= table.clientWidth + 1),
          ),
      ).toBe(true);
    }
  }
  diagnostics.assertClean();
});

test("retrying a failed attachment does not create another project or reupload saved files", async ({
  page,
  request,
}) => {
  await loginAs(page, "Администратор платформы", "/admin/projects");
  const token = await page.evaluate(
    async () =>
      (await (await fetch("/api/access/v1/session/token")).json()).access_token,
  );
  const title = "E2E upload " + Date.now();
  let creates = 0;
  let uploads = 0;
  page.on("request", (req) => {
    if (
      req.method() === "POST" &&
      new URL(req.url()).pathname === "/api/projects/v1/admin/projects"
    )
      creates++;
  });
  await page.route(
    "**/api/projects/v1/admin/projects/*/attachments",
    async (route) => {
      if (++uploads === 1)
        await route.fulfill({
          status: 422,
          json: { detail: "Upload unavailable" },
        });
      else await route.continue();
    },
  );
  await page.getByRole("button", { name: "Создать проект" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Название", { exact: true }).fill(title);
  for (const label of ["Краткое описание", "Полное описание", "Цель"])
    await dialog
      .getByLabel(label, { exact: true })
      .fill("Тест загрузки вложений");
  await dialog.locator('input[type="file"]').setInputFiles(
    ["one.txt", "two.txt"].map((name) => ({
      name,
      mimeType: "text/plain",
      buffer: Buffer.from(name),
    })),
  );
  const created = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      new URL(r.url()).pathname === "/api/projects/v1/admin/projects",
  );
  await dialog.getByRole("button", { name: "Создать проект" }).click();
  const response = await created;
  expect(response.status()).toBe(201);
  const { id } = await response.json();
  const headers = { Authorization: "Bearer " + token };
  const path = "/api/projects/v1/admin/projects/" + id;
  try {
    await expect(dialog.getByText("Проект сохранён")).toBeVisible();
    await dialog.getByRole("button", { name: "Повторить загрузку" }).click();
    await expect(dialog).toBeHidden();
    expect(creates).toBe(1);
    expect(uploads).toBe(3);
    const saved = await (await request.get(path, { headers })).json();
    expect(
      saved.attachments
        .map((file: { file_name: string }) => file.file_name)
        .sort(),
    ).toEqual(["one.txt", "two.txt"]);
  } finally {
    await request.delete(path, { headers });
  }
});
