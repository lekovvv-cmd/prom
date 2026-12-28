import { LogIn, LogOut, UserRound, X } from "lucide-react";
import { useState } from "react";
import { matchModule } from "@prom/platform-contracts";
import { NavLink, useLocation } from "react-router-dom";

import { useAuth } from "@prom/auth";
import { Button } from "@prom/ui/Button";
import utmnLogo from "./assets/utmn-logo.png";

import { ServiceSwitcher, useServiceNavigation } from "./ServiceSwitcher";
export { ServiceNavigationProvider } from "./ServiceSwitcher";

export function Header() {
  const { hasPermission, isAdmin, isAuthenticated, logout, modules, user } =
    useAuth();
  const location = useLocation();
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const isMobileMenuOpen = openMenuPath === location.pathname;
  const registeredServices = useServiceNavigation();
  const availableServices = isAuthenticated
    ? registeredServices.filter((service) =>
        modules.some((module) => module.id === service.id),
      )
    : registeredServices;
  const current = matchModule(availableServices, location.pathname);
  const profilePath = availableServices.find(
    (service) => service.profilePath,
  )?.profilePath;
  const navigation =
    current?.navigation.filter(
      (item) =>
        (!item.visible ||
          item.visible({ isAuthenticated, isAdmin, hasPermission })) &&
        (isAdmin || (item.requiredPermissions ?? []).every(hasPermission)),
    ) ?? [];

  return (
    <header
      onKeyDown={(event) => {
        if (event.key === "Escape" && isMobileMenuOpen) {
          setOpenMenuPath(null);
          event.currentTarget
            .querySelector<HTMLButtonElement>(".mobile-menu-toggle")
            ?.focus();
        }
      }}
      className={`app-header${isMobileMenuOpen ? " mobile-menu-open" : ""}`}
    >
      <div className="header-identity">
        <NavLink
          className="brand"
          onClick={() => setOpenMenuPath(null)}
          to={current?.basePath ?? "/"}
        >
          <img className="brand-logo" src={utmnLogo} alt="UTMN" />
        </NavLink>
        {availableServices.length > 1 && (
          <ServiceSwitcher
            key={location.pathname}
            services={availableServices}
          />
        )}
      </div>
      {navigation.length > 0 ? (
        <nav
          id="header-navigation"
          className="main-nav"
          aria-label="Навигация"
          onClick={() => setOpenMenuPath(null)}
        >
          {navigation.map(({ id, title, path, icon: Icon }) => (
            <NavLink key={id} end={path === "/"} to={path}>
              {Icon && <Icon size={15} aria-hidden="true" />}
              {title}
            </NavLink>
          ))}
        </nav>
      ) : null}
      {current || isAuthenticated ? (
        <div className="header-auth">
          <div className="header-auth-actions">
            {isAuthenticated ? (
              <>
                {profilePath && (
                  <NavLink
                    className="user-chip user-chip-link"
                    to={profilePath}
                    aria-label={
                      user?.email ? `Профиль: ${user.email}` : "Профиль"
                    }
                    onClick={() => setOpenMenuPath(null)}
                  >
                    <UserRound size={18} />
                    <span>{user?.display_name || "Профиль"}</span>
                    <small>{user?.email}</small>
                  </NavLink>
                )}
                <Button variant="ghost" aria-label="Выйти" onClick={logout}>
                  <LogOut size={16} />
                  Выйти
                </Button>
              </>
            ) : (
              <NavLink
                className="button button-secondary"
                to="/login"
                aria-label="Войти"
              >
                <LogIn size={16} />
                Войти
              </NavLink>
            )}
          </div>
        </div>
      ) : null}
      {navigation.length > 0 ? (
        <button
          className="mobile-menu-toggle"
          type="button"
          aria-label={isMobileMenuOpen ? "Закрыть меню" : "Открыть меню"}
          aria-expanded={isMobileMenuOpen}
          aria-controls="header-navigation"
          onClick={() =>
            setOpenMenuPath(isMobileMenuOpen ? null : location.pathname)
          }
        >
          {isMobileMenuOpen ? (
            <X size={22} aria-hidden="true" />
          ) : (
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
      ) : null}
    </header>
  );
}
