import { lazy, Suspense } from "react";
import { useAuth } from "@prom/auth";
import { Header } from "@prom/layout";
import { Navigate, useLocation } from "react-router-dom";

import {
  getPlatformModule,
  getPlatformModuleForPath,
  platformModules,
} from "../modules/registry";
import { ModuleSelectorPage } from "../../pages/module-selector/ui/ModuleSelectorPage";
import { ModuleErrorBoundary } from "@prom/ui/ModuleErrorBoundary";
import { Spinner } from "@prom/ui/Spinner";

const LoginPage = lazy(() =>
  import("../../pages/login/ui/LoginPage").then((module) => ({
    default: module.LoginPage,
  })),
);

const moduleRoutes = new Map(
  platformModules.map((manifest) => [manifest.id, lazy(manifest.loadRoutes)]),
);

function ModuleRoute({ moduleId }: { moduleId: string }) {
  const manifest = getPlatformModule(moduleId);
  const RoutesComponent = moduleRoutes.get(moduleId);
  if (!manifest || !RoutesComponent) return <Navigate to="/" replace />;
  return (
    <ModuleErrorBoundary
      key={moduleId}
      moduleId={moduleId}
      moduleName={manifest.title}
    >
      <Suspense
        fallback={<Spinner label={`Загружаем модуль ${manifest.title}`} />}
      >
        <RoutesComponent />
      </Suspense>
    </ModuleErrorBoundary>
  );
}

export function AppRouter() {
  const location = useLocation();
  const { isLoading, isAuthenticated, modules, isAdmin, hasPermission } =
    useAuth();
  if (isLoading) return <Spinner label="Проверяем авторизацию" />;
  if (location.pathname === "/") return <ModuleSelectorPage />;
  if (location.pathname === "/login")
    return (
      <Suspense fallback={<Spinner label="Загружаем страницу входа" />}>
        <LoginPage />
      </Suspense>
    );

  const manifest = getPlatformModuleForPath(location.pathname);
  if (manifest && !isAuthenticated && !manifest.publicEntry)
    return (
      <Navigate
        replace
        to={
          "/login?next=" +
          encodeURIComponent(location.pathname + location.search)
        }
      />
    );
  if (
    manifest &&
    isAuthenticated &&
    (!modules.some((module) => module.id === manifest.id) ||
      (!isAdmin && !manifest.requiredPermissions.every(hasPermission)))
  ) {
    return (
      <>
        <title>Нет доступа · ШПИУ</title>
        <Header />
        <main className="page">
          <h1>Нет доступа к сервису «{manifest.title}»</h1>
          <a href="/">Доступные сервисы</a>
        </main>
      </>
    );
  }
  if (manifest) return <ModuleRoute moduleId={manifest.id} />;

  return <Navigate to="/" replace />;
}
