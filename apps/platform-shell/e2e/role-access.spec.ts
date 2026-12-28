import { expect, test } from "@playwright/test";

import {
  attachScreenshot,
  expectNoHorizontalOverflow,
  watchPage,
} from "./helpers";

for (const [width, height] of [
  [1920, 1080],
  [1366, 768],
  [390, 844],
  [360, 800],
]) {
  test(
    "single module entry, search and logout at " + width + "x" + height,
    async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height });
      const diagnostics = watchPage(page);
      await page.goto("/");
      // Additional manifests are selectable before the user's permissions are known.
      await page
        .locator(".module-selector-card, .login-form")
        .first()
        .waitFor();
      if (await page.locator(".module-selector-card").count()) {
        await page
          .locator('.module-selector-card[href="/login?next=%2Fprojects"]')
          .click();
      }
      await expect(page).toHaveURL(/\/login\?next=%2Fprojects$/);
      await expectNoHorizontalOverflow(page);
      const roles = page.locator(".role-option");
      await expect(roles).toHaveCount(3);
      expect(
        await roles.evaluateAll((cards) =>
          cards.every((card) =>
            Array.from(card.children).every(
              (label) => label.scrollWidth <= label.clientWidth + 1,
            ),
          ),
        ),
      ).toBe(true);
      await attachScreenshot(page, testInfo, "login");
      await page.getByRole("button").filter({ hasText: "Сотрудник" }).click();
      await page.getByRole("button", { name: "Войти", exact: true }).click();
      await expect(
        page.getByRole("heading", { name: "Витрина проектов" }),
      ).toBeVisible();
      await expect(page.locator(".service-switcher")).toHaveCount(0);
      await page.getByLabel("Поиск").fill("Наставничество");
      await expect(page.locator(".project-card")).toHaveCount(1);
      await expect(
        page
          .locator(".project-list")
          .getByText("Наставничество для новых преподавателей", {
            exact: true,
          }),
      ).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await attachScreenshot(page, testInfo, "projects");
      const filters = page.getByRole("button", {
        name: /Фильтры и сортировка/,
      });
      if (await filters.isVisible()) await filters.click();
      const status = page.locator('select[name="status"]');
      await status.selectOption("paused");
      await expect(page.getByText("Проекты не найдены")).toBeVisible();
      await status.selectOption("active");
      await expect(page.locator(".project-list")).toBeVisible();
      await page.goto("/");
      await expect(page).toHaveURL(/\/projects$/);
      if (width < 761)
        await page.getByRole("button", { name: "Открыть меню" }).click();
      await expect(
        page.getByRole("link", { name: "Мои проекты" }),
      ).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await page.getByRole("link", { name: /Профиль:/ }).click();
      await expect(page.getByLabel("Email")).toHaveValue("employee@utmn.ru");
      await expectNoHorizontalOverflow(page);
      await page.getByRole("button", { name: "Выйти" }).click();
      await expect(page).toHaveURL(/\/login\?next=%2Fprofile$/);
      await expect
        .poll(async () =>
          (await page.context().cookies()).some(
            (cookie) => cookie.name === "prom_session",
          ),
        )
        .toBe(false);
      expect(
        await page.evaluate(() =>
          localStorage.getItem("shpiu_project_showcase_token"),
        ),
      ).toBeNull();
      diagnostics.assertClean();
    },
  );
}
