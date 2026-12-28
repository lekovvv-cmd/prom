import { ArrowUp, FolderKanban } from "lucide-react";
import { Link, Navigate } from "react-router-dom";

import { useAuth } from "@prom/auth";
import { Header } from "@prom/layout";
import { platformModules } from "../../../app/modules/registry";

export function ModuleSelectorPage() {
  const { isAuthenticated, modules, isLoading } = useAuth();
  const availableModules = isAuthenticated
    ? platformModules.filter((manifest) =>
        modules.some((module) => module.id === manifest.id),
      )
    : platformModules;

  if (isLoading) return null;
  if (availableModules.length === 1) {
    const target = availableModules[0].basePath;
    return (
      <Navigate
        replace
        to={
          isAuthenticated ? target : "/login?next=" + encodeURIComponent(target)
        }
      />
    );
  }
  if (!availableModules.length)
    return (
      <>
        <title>Нет доступных сервисов · ШПИУ</title>
        <Header />
        <main className="page">
          <h1>Нет доступных сервисов</h1>
          <p>Обратитесь к администратору платформы для получения доступа.</p>
        </main>
      </>
    );
  return (
    <>
      <Header />
      <title>Сервисы · ШПИУ</title>
      <main className="module-selector-page">
        <section
          className="module-selector"
          aria-labelledby="module-selector-title"
        >
          <div className="module-selector-heading">
            <p className="eyebrow">PROM</p>
            <h1 id="module-selector-title">Выберите сервис</h1>
            <p>Единая точка входа в рабочие сервисы университета.</p>
          </div>
          <div className="module-selector-grid">
            {availableModules.map((manifest) => {
              const target = isAuthenticated
                ? manifest.basePath
                : `/login?next=${encodeURIComponent(manifest.basePath)}`;
              return (
                <Link
                  className="module-selector-card"
                  key={manifest.id}
                  to={target}
                >
                  <span className="module-selector-icon">
                    <FolderKanban size={28} aria-hidden="true" />
                  </span>
                  <span className="module-selector-card-copy">
                    <strong>{manifest.title}</strong>
                    <span>{manifest.description}</span>
                  </span>
                  <ArrowUp size={20} aria-hidden="true" />
                </Link>
              );
            })}
          </div>
        </section>
      </main>
    </>
  );
}
