import { useQuery } from "@tanstack/react-query";
import { useDelayedSearch } from "../../../api/useDelayedSearch";
import { useId, useMemo, useState } from "react";

import { getCompetencies } from "../api/competencyApi";

import { joinCompetencies, splitCompetencies } from "../lib/competencies";
import { Button } from "@prom/ui/Button";
import { Input } from "@prom/ui/Input";

type Props = {
  label: string;
  value: string | null | undefined;
  onChange: (value: string) => void;
};

export function CompetencyPicker({ label, value, onChange }: Props) {
  const selected = useMemo(() => splitCompetencies(value), [value]);
  const [query, setQuery] = useState("");
  const [customValue, setCustomValue] = useState("");
  const id = useId();
  const term = useDelayedSearch(query);
  const { data: items = [], isLoading } = useQuery({
    queryKey: ["competencies", term],
    queryFn: () => getCompetencies(term),
  });
  const available = items.filter((item) => !selected.includes(item.name));

  function setSelected(next: string[]) {
    onChange(joinCompetencies(next));
  }

  function add(name: string) {
    if (!name.trim() || selected.includes(name.trim())) {
      return;
    }
    setSelected([...selected, name.trim()]);
    setCustomValue("");
  }

  function remove(name: string) {
    setSelected(selected.filter((item) => item !== name));
  }

  return (
    <div className="competency-picker">
      <div className="field-label">{label}</div>
      <div className="competency-selected" aria-label="Выбранные компетенции">
        {selected.length === 0 ? (
          <span className="muted">Компетенции не выбраны</span>
        ) : (
          selected.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => remove(item)}
              className="chip chip-selected"
            >
              {item}
              <span aria-hidden="true">×</span>
            </button>
          ))
        )}
      </div>
      <div className="competency-search">
        <Input
          label="Поиск по справочнику"
          id={id + "-search"}
          type="search"
          name={`${label}-search`}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="SQL, интервью, UX..."
        />
      </div>
      <div className="competency-options">
        {!isLoading && !available.length && (
          <span className="muted">Нет других совпадений</span>
        )}
        {available.map((item) => (
          <button
            key={item.name}
            type="button"
            className="chip"
            onClick={() => add(item.name)}
          >
            {item.name}
            <small>{item.group}</small>
          </button>
        ))}
      </div>
      <div className="inline-add">
        <Input
          label="Своя компетенция"
          id={id + "-custom"}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              add(customValue);
            }
          }}
          name={`${label}-custom`}
          value={customValue}
          onChange={(event) => setCustomValue(event.target.value)}
          placeholder="Например: бренд-исследования"
        />
        <Button
          type="button"
          variant="secondary"
          disabled={
            !customValue.trim() || selected.includes(customValue.trim())
          }
          onClick={() => add(customValue)}
        >
          Добавить
        </Button>
      </div>
    </div>
  );
}
