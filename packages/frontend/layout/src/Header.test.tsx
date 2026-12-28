import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@prom/auth", () => ({
  useAuth: () => ({
    hasPermission: () => true,
    isAdmin: true,
    isAuthenticated: true,
    logout: vi.fn(),
    modules: [
      { id: "projects", permissions: [] },
      { id: "reviews", permissions: [] },
    ],
    user: { email: "admin@utmn.ru", display_name: "Администратор" },
  }),
}));

import { Header, ServiceNavigationProvider } from "./Header";

describe("Header", () => {
  it("derives the selected service from its registered route prefixes", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/admin/reviews/access"]}>
        <ServiceNavigationProvider
          services={[
            {
              id: "projects",
              title: "Проекты",
              basePath: "/projects",
              navigation: [],
              routePrefixes: ["/projects", "/admin"],
            },
            {
              id: "reviews",
              title: "Проверки",
              basePath: "/reviews",
              navigation: [],
              routePrefixes: ["/reviews", "/admin/reviews"],
            },
          ]}
        >
          <Header />
        </ServiceNavigationProvider>
      </MemoryRouter>,
    );
    expect(html).toContain('aria-label="Сервисы: Проверки"');
    expect(html).not.toContain('class="module-switcher"');
  });

  it("does not select a registered service without module access", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/library"]}>
        <ServiceNavigationProvider
          services={[
            {
              id: "library",
              title: "Библиотека",
              basePath: "/library",
              navigation: [],
              routePrefixes: ["/library"],
            },
          ]}
        >
          <Header />
        </ServiceNavigationProvider>
      </MemoryRouter>,
    );
    expect(html).not.toContain("service-switcher");
    expect(html).not.toContain("Библиотека");
  });

  it("shows profile and navigation without a switcher for one service", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/projects"]}>
        <ServiceNavigationProvider
          services={[
            {
              id: "projects",
              title: "Проекты",
              basePath: "/projects",
              profilePath: "/profile",
              routePrefixes: ["/projects"],
              navigation: [{ id: "list", title: "Витрина", path: "/projects" }],
            },
          ]}
        >
          <Header />
        </ServiceNavigationProvider>
      </MemoryRouter>,
    );
    expect(html).toContain('aria-label="Профиль: admin@utmn.ru"');
    expect(html).toContain("Витрина");
    expect(html).not.toContain("service-switcher");
  });
  it("allows logout outside product modules", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Header />
      </MemoryRouter>,
    );
    expect(html).toContain('alt="UTMN"');
    expect(html).toContain("Выйти");
  });
});
