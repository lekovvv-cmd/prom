import { Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@prom/ui/Button";
import { deleteArchivedProject } from "../api/deleteArchivedProject";

export function DeleteArchivedProjectButton({
  projectId,
  onDeleted,
}: {
  projectId: string;
  onDeleted: () => void;
}) {
  const [error, setError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleDelete() {
    const confirmed = window.confirm(
      "Удалить проект из архива? Запись останется в базе данных, но исчезнет из списка архива.",
    );
    if (!confirmed) {
      return;
    }
    setError(false);
    setIsSubmitting(true);
    try {
      await deleteArchivedProject(projectId);
      onDeleted();
    } catch {
      setError(true);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <Button variant="danger" onClick={handleDelete} disabled={isSubmitting}>
        <Trash2 size={16} />
        Удалить
      </Button>
      {error && (
        <span role="alert" className="form-error">
          Не удалось удалить проект. Повторите попытку.
        </span>
      )}
    </>
  );
}
