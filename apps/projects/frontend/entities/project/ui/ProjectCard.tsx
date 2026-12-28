import { ArrowUpRight, FileCheck2, UserRound } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { splitCompetencies } from "../../competency/lib/competencies";
import type { Project } from "../model/types";
import { ProjectPriorityBadge } from "./ProjectPriorityBadge";
import { ProjectStatusBadge } from "./ProjectStatusBadge";
import { formatPeriod } from "@prom/utils/date";
import { Card } from "@prom/ui/Card";

export function ProjectCard({
  project,
  isSelected = false,
  onSelect,
  detailsPath,
}: {
  project: Project;
  isSelected?: boolean;
  onSelect?: (projectId: string) => void;
  detailsPath?: string;
}) {
  const { search } = useLocation();
  const competencies = splitCompetencies(project.required_competencies).slice(
    0,
    4,
  );

  return (
    <Card
      className={`project-card ${isSelected ? "project-card-selected" : ""}`}
    >
      <Link
        className="project-card-main"
        to={detailsPath ?? `/projects/${project.id}`}
        state={{ listSearch: search }}
        aria-current={isSelected ? "true" : undefined}
        onMouseEnter={() => onSelect?.(project.id)}
        onFocus={() => onSelect?.(project.id)}
      >
        <span className="card-topline">
          <ProjectStatusBadge status={project.status} />
          <ProjectPriorityBadge priority={project.priority} />
          <ArrowUpRight
            className="card-link-icon"
            aria-hidden="true"
            size={18}
          />
        </span>
        <span className="project-card-title">{project.title}</span>
        <span className="project-card-description">
          {project.short_description}
        </span>
        {competencies.length > 0 && (
          <span className="competency-inline">
            {competencies.map((competency) => (
              <span className="chip" key={competency}>
                {competency}
              </span>
            ))}
          </span>
        )}
      </Link>

      <dl className="project-card-meta">
        <div>
          <dt>Срок</dt>
          <dd>{formatPeriod(project.start_date, project.end_date)}</dd>
        </div>
        <div>
          <dt>Ответственный</dt>
          <dd>
            <UserRound size={15} />
            {project.responsible?.full_name ?? "Не указан"}
          </dd>
        </div>
        <div>
          <dt>Отклики</dt>
          <dd>
            <FileCheck2 size={15} />
            {project.responses_count}
          </dd>
        </div>
      </dl>
    </Card>
  );
}
