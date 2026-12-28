import type { ComponentType } from "react";

export type PlatformModuleNavigationItem = {
  id: string;
  title: string;
  path: string;
  requiredPermissions?: string[];
  icon?: ComponentType<{ size: number }>;
  visible?: (user: {
    isAdmin: boolean;
    isAuthenticated: boolean;
    hasPermission: (code: string) => boolean;
  }) => boolean;
};

export type PlatformModuleManifest = {
  id: string;
  title: string;
  description?: string;
  basePath: string;
  profilePath?: string;
  publicEntry?: boolean;
  routePrefixes: string[];
  requiredPermissions: string[];
  loadRoutes: () => Promise<{ default: ComponentType }>;
  navigation: PlatformModuleNavigationItem[];
};

export function matchModule<
  T extends Pick<PlatformModuleManifest, "routePrefixes">,
>(services: readonly T[], pathname: string) {
  return services
    .flatMap((service) =>
      service.routePrefixes.map((prefix) => ({ service, prefix })),
    )
    .filter(
      ({ prefix }) => pathname === prefix || pathname.startsWith(prefix + "/"),
    )
    .sort((a, b) => b.prefix.length - a.prefix.length)[0]?.service;
}
