import { ArrowLeft } from "lucide-react";
import { useEffect } from "react";
import { Link, useLocation, useNavigationType } from "react-router-dom";
import { keepShortRussianWords } from "./typography";

export function PageLayout({
  title,
  subtitle,
  summary,
  actions,
  backLink,
  children,
}: {
  title: string;
  summary?: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  backLink?: { to: string; label: string };
  children: React.ReactNode;
}) {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  useEffect(() => {
    if (navigationType === "PUSH") window.scrollTo(0, 0);
  }, [pathname, navigationType]);
  return (
    <>
      <title>{title + " · ШПИУ"}</title>
      <main className="page">
        {backLink && (
          <Link className="page-back-link" to={backLink.to}>
            <ArrowLeft size={16} aria-hidden="true" />
            {backLink.label}
          </Link>
        )}
        <div className="page-title-row">
          <div>
            <div className="page-heading">
              <h1>{title}</h1>
              {summary != null && (
                <span className="page-summary" role="status">
                  {summary}
                </span>
              )}
            </div>
            {subtitle && (
              <p>
                {typeof subtitle === "string"
                  ? keepShortRussianWords(subtitle)
                  : subtitle}
              </p>
            )}
          </div>
          {actions && <div className="page-actions">{actions}</div>}
        </div>
        {children}
      </main>
    </>
  );
}
