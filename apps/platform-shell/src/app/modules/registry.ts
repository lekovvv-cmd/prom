import {
  matchModule,
  type PlatformModuleManifest,
} from "@prom/platform-contracts";

import { projectsManifest } from "../../../../projects/frontend/manifest";

// Generated imports

export const platformModules: readonly PlatformModuleManifest[] = [
  projectsManifest,
  // Generated manifests
];

export function getPlatformModule(
  id: string,
): PlatformModuleManifest | undefined {
  return platformModules.find((module) => module.id === id);
}

export function getPlatformModuleForPath(
  pathname: string,
): PlatformModuleManifest | undefined {
  return matchModule(platformModules, pathname);
}
