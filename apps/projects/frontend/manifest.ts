import { BarChart3, FolderKanban, MessageSquare, Table2 } from "lucide-react";
import { canManageProjects } from "./entities/user/lib/projectPermissions";
import type { PlatformModuleManifest } from "@prom/platform-contracts";

export const projectsManifest: PlatformModuleManifest = {
  id: "projects",
  title: "Проекты",
  description: "Проектные инициативы, команды, отклики и отчётность",
  basePath: "/projects",
  routePrefixes: [
    "/projects",
    "/my/projects",
    "/my/responses",
    "/profile",
    "/admin/projects",
    "/admin/responses",
    "/admin/stats",
    "/admin",
  ],
  requiredPermissions: ["projects.access"],
  loadRoutes: () => import("./routes"),
  profilePath: "/profile",
  publicEntry: true,
  navigation: [
    { id: "projects", title: "Витрина", path: "/projects", icon: FolderKanban },
    {
      id: "mine",
      title: "Мои проекты",
      path: "/my/projects",
      icon: FolderKanban,
      visible: ({ isAuthenticated, isAdmin }) => isAuthenticated && !isAdmin,
    },
    {
      id: "responses",
      title: "Мои отклики",
      path: "/my/responses",
      icon: MessageSquare,
      visible: ({ isAuthenticated, isAdmin }) => isAuthenticated && !isAdmin,
    },
    {
      id: "manage",
      title: "Управление",
      path: "/admin/projects",
      icon: Table2,
      visible: ({ hasPermission }) => canManageProjects(hasPermission),
    },
    {
      id: "inbox",
      title: "Отклики",
      path: "/admin/responses",
      icon: MessageSquare,
      visible: ({ hasPermission }) => canManageProjects(hasPermission),
    },
    {
      id: "stats",
      title: "Статистика",
      path: "/admin/stats",
      icon: BarChart3,
      requiredPermissions: ["platform.admin"],
    },
  ],
};
