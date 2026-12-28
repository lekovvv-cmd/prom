import { expect, test } from "@playwright/test";
import { loginAs, watchPage } from "./helpers";

test("administrator opens a period, employee submits and administrator closes it", async ({
  page,
  browser,
}) => {
  const period = "E2E период " + Date.now();
  const work = "Сверены результаты проекта " + Date.now();
  const adminDiagnostics = watchPage(page);
  await loginAs(page, "Администратор платформы", "/profile");
  await page.getByLabel("Название периода").fill(period);
  await page.getByRole("button", { name: "Открыть период" }).click();
  await expect(page.locator(".report-active-period")).toContainText(period);
  const employee = await browser.newPage({ baseURL: page.url() });
  try {
    const diagnostics = watchPage(employee);
    await loginAs(employee, "Сотрудник", "/profile");
    await employee.getByLabel("Выполненная работа").fill(work);
    await employee.getByRole("button", { name: "Подать отчёт" }).click();
    await expect(
      employee.getByText("Полугодовой отчёт сохранён"),
    ).toBeVisible();
    await employee.reload();
    await expect(employee.getByLabel("Выполненная работа")).toHaveValue(work);
    diagnostics.assertClean();
    await page.reload();
    await expect(
      page.locator(".report-list-item").filter({ hasText: work }),
    ).toContainText(period);
  } finally {
    await employee.close();
    await page.getByRole("button", { name: "Закрыть период" }).click();
    await expect(page.getByText("Период отчётности закрыт")).toBeVisible();
  }
  adminDiagnostics.assertClean();
});
