import { useQuery } from "@tanstack/react-query";
import { useDelayedSearch } from "../../../api/useDelayedSearch";
import { SlidersHorizontal, RotateCcw } from "lucide-react";
import { useId, useState } from "react";

import { getCompetencies } from "../../../entities/competency/api/competencyApi";
import {
  joinCompetencies,
  splitCompetencies,
} from "../../../entities/competency/lib/competencies";
import type { Competency } from "../../../entities/competency/model/types";
import type { ProjectFiltersState } from "../model/types";
import { Input } from "@prom/ui/Input";
import { Select } from "@prom/ui/Select";

type Props = {
  value: ProjectFiltersState;
  onChange: (nextValue: ProjectFiltersState) => void;
  includeDraft?: boolean;
  includeArchived?: boolean;
  hideStatus?: boolean;
};

export function getVisibleCompetencySuggestions(
  competencies: Competency[],
  selected: string[] = [],
) {
  const selectedSet = new Set(selected);
  return competencies
    .filter((competency) => !selectedSet.has(competency.name))
    .slice(0, 8);
}

export function ProjectFilters({
  value,
  onChange,
  includeDraft = false,
  includeArchived = false,
  hideStatus = false,
}: Props) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersId = useId();
  const activeFilters =
    Number(Boolean(!hideStatus && value.status)) +
    Number(Boolean(value.project_type)) +
    splitCompetencies(value.competency).length +
    Number(Boolean(value.sort && value.sort !== "created_at_desc"));
  const [competencySearch, setCompetencySearch] = useState("");
  const query = useDelayedSearch(competencySearch);
  const { data: competencies = [] } = useQuery({
    queryKey: ["competencies", query],
    queryFn: () => getCompetencies(query),
  });
  const selectedCompetencies = splitCompetencies(value.competency);
  const visibleCompetencies = getVisibleCompetencySuggestions(
    competencies,
    selectedCompetencies,
  );

  function updateCompetencies(nextCompetencies: string[]) {
    onChange({ ...value, competency: joinCompetencies(nextCompetencies) });
  }

  function addCompetency(name: string) {
    const normalized = name.trim();
    if (!normalized || selectedCompetencies.includes(normalized)) {
      return;
    }
    updateCompetencies([...selectedCompetencies, normalized]);
    setCompetencySearch("");
  }

  function removeCompetency(name: string) {
    updateCompetencies(
      selectedCompetencies.filter((competency) => competency !== name),
    );
  }

  return (
    <div className="filters project-filters">
      <Input
        type="search"
        label="Поиск"
        name="search"
        value={value.search ?? ""}
        onChange={(event) => onChange({ ...value, search: event.target.value })}
        placeholder="Название проекта"
      />
      <button
        type="button"
        className="project-filters-toggle"
        aria-expanded={filtersOpen}
        aria-controls={filtersId}
        onClick={() => setFiltersOpen((open) => !open)}
      >
        <SlidersHorizontal size={16} aria-hidden="true" />
        {filtersOpen ? "Скрыть фильтры" : "Фильтры и сортировка"}
        {activeFilters > 0 ? ` · ${activeFilters}` : ""}
      </button>
      {(activeFilters > 0 || value.search || competencySearch) && (
        <button
          type="button"
          className="filters-reset"
          onClick={() => {
            setCompetencySearch("");
            onChange({ limit: value.limit, sort: "created_at_desc" });
          }}
        >
          <RotateCcw size={14} aria-hidden="true" /> Сбросить всё
        </button>
      )}
      <div
        id={filtersId}
        className={`project-filter-options${filtersOpen ? " is-open" : ""}`}
      >
        {!hideStatus && (
          <Select
            label="Статус"
            name="status"
            value={value.status ?? ""}
            isClearable
            clearLabel="Сбросить фильтр по статусу"
            onClear={() => onChange({ ...value, status: "" })}
            onChange={(event) =>
              onChange({
                ...value,
                status: event.target.value as ProjectFiltersState["status"],
              })
            }
          >
            <option value="">Все статусы</option>
            {includeDraft && <option value="draft">Черновик</option>}
            <option value="active">Активен</option>
            <option value="paused">Пауза</option>
            <option value="completed">Завершён</option>
            {includeArchived && <option value="archived">Архив</option>}
          </Select>
        )}
        <Select
          label="Тип"
          name="project_type"
          value={value.project_type ?? ""}
          isClearable
          clearLabel="Сбросить фильтр по типу"
          onClear={() => onChange({ ...value, project_type: "" })}
          onChange={(event) =>
            onChange({
              ...value,
              project_type: event.target
                .value as ProjectFiltersState["project_type"],
            })
          }
        >
          <option value="">Все типы</option>
          <option value="strategic">Стратегический</option>
        </Select>
        <Select
          label="Сортировка"
          name="sort"
          value={value.sort ?? "created_at_desc"}
          onChange={(event) =>
            onChange({
              ...value,
              sort: event.target.value as ProjectFiltersState["sort"],
            })
          }
        >
          <option value="created_at_desc">Новые сначала</option>
          <option value="created_at_asc">Старые сначала</option>
          <option value="priority_desc">Высокий приоритет</option>
          <option value="priority_asc">Низкий приоритет</option>
        </Select>
        <div className="competency-filter-field">
          <Input
            label="Компетенции"
            name="competency"
            value={competencySearch}
            onChange={(event) => setCompetencySearch(event.target.value)}
            placeholder="SQL, интервью..."
          />
          <div
            className="filter-chips"
            role="group"
            aria-label="Фильтр по компетенциям"
          >
            {query === competencySearch &&
              query &&
              visibleCompetencies.length === 0 && (
                <span className="muted">Нет подходящих компетенций</span>
              )}
            {selectedCompetencies.length > 0 && (
              <button
                type="button"
                className="chip"
                onClick={() => updateCompetencies([])}
              >
                Сбросить все компетенции
              </button>
            )}
            {selectedCompetencies.map((competency) => (
              <button
                key={competency}
                type="button"
                className="chip chip-selected"
                onClick={() => removeCompetency(competency)}
              >
                {competency}
                <span aria-hidden="true">×</span>
              </button>
            ))}
            {visibleCompetencies.map((competency) => (
              <button
                key={competency.name}
                type="button"
                className="chip"
                onClick={() => addCompetency(competency.name)}
              >
                {competency.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
