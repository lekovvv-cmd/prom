import { Archive } from "lucide-react";
import { useState } from "react";

import { Button } from "@prom/ui/Button";
import { archiveProject } from "../api/archiveProject";

export function ArchiveProjectButton({
  projectId,
  onArchived,
}: {
  projectId: string;
  onArchived: () => void;
}) {
  const [error, setError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleArchive() {
    const confirmed = window.confirm(
      "Архивировать проект? Он исчезнет из публичной витрины.",
    );
    if (!confirmed) {
      return;
    }
    setError(false);
    setIsSubmitting(true);
    try {
      await archiveProject(projectId);
      onArchived();
    } catch {
      setError(true);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <Button variant="ghost" onClick={handleArchive} disabled={isSubmitting}>
        <Archive size={16} />
        Архив
      </Button>
      {error && (
        <span role="alert" className="form-error">
          Не удалось отправить проект в архив. Повторите попытку.
        </span>
      )}
    </>
  );
}
