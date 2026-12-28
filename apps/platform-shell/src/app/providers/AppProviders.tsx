import { ServiceNavigationProvider } from "@prom/layout";
import { platformModules } from "../modules/registry";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "@prom/auth";
import { closeAccessSession, getAccessSession } from "@prom/auth/api";
import { useState } from "react";
import { BrowserRouter } from "react-router-dom";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <BrowserRouter>
      <AuthProvider
        loadSession={getAccessSession}
        closeSession={closeAccessSession}
      >
        <SessionQueries>{children}</SessionQueries>
      </AuthProvider>
    </BrowserRouter>
  );
}

function SessionQueries({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  return <QueryScope key={user?.id ?? "guest"}>{children}</QueryScope>;
}

// A new identity must never reuse the preceding account's private lists.
function QueryScope({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
          mutations: { retry: 0 },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ServiceNavigationProvider services={platformModules}>
        {children}
      </ServiceNavigationProvider>
    </QueryClientProvider>
  );
}
