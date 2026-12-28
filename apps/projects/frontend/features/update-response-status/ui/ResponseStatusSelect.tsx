import { useState } from "react";
import type { ProjectResponseStatus } from "../../../entities/project-response/model/types";
import { responseStatusLabels } from "../../../entities/project-response/ui/ResponseStatusBadge";
import { Select } from "@prom/ui/Select";
import { updateResponseStatus } from "../api/updateResponseStatus";

const transitions: Record<ProjectResponseStatus, ProjectResponseStatus[]> = {
  new: ["viewed", "contacted", "accepted", "rejected", "cancelled"],
  viewed: ["contacted", "accepted", "rejected", "cancelled"],
  contacted: ["accepted", "rejected", "cancelled"],
  accepted: [],
  rejected: [],
  cancelled: [],
};

export function ResponseStatusSelect({
  responseId,
  value,
  onUpdated,
  hideWhenFinal = false,
}: {
  responseId: string;
  value: ProjectResponseStatus;
  onUpdated: () => void;
  hideWhenFinal?: boolean;
}) {
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const final = !transitions[value].length;
  if (hideWhenFinal && final) return null;
  async function handleChange(status: ProjectResponseStatus) {
    setSaving(true);
    setError(false);
    try {
      await updateResponseStatus(responseId, status);
      onUpdated();
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <Select
        aria-label="Изменить статус отклика"
        name={`status-${responseId}`}
        value={value}
        disabled={saving || final}
        onChange={(event) =>
          void handleChange(event.target.value as ProjectResponseStatus)
        }
      >
        {[value, ...transitions[value]].map((status) => (
          <option key={status} value={status}>
            {responseStatusLabels[status]}
          </option>
        ))}
      </Select>
      {error && (
        <span className="form-error" role="alert">
          Статус не изменён. Повторите попытку.
        </span>
      )}
    </>
  );
}
