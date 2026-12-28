import { X } from "lucide-react";
import { useState } from "react";

import type { ProjectResponseStatus } from "../../../entities/project-response/model/types";
import { Button } from "@prom/ui/Button";
import { withdrawProjectResponse } from "../api/withdrawProjectResponse";

const withdrawableStatuses: ProjectResponseStatus[] = [
  "new",
  "viewed",
  "contacted",
];

export function canWithdrawResponse(status: ProjectResponseStatus) {
  return withdrawableStatuses.includes(status);
}

export function WithdrawProjectResponseButton({
  responseId,
  status,
  onWithdrawn,
}: {
  responseId: string;
  status: ProjectResponseStatus;
  onWithdrawn: () => void;
}) {
  const [error, setError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const canWithdraw = canWithdrawResponse(status);

  if (!canWithdraw) return null;
  async function handleWithdraw() {
    const confirmed = window.confirm(
      "Отозвать отклик? После этого можно будет отправить новую заявку на проект.",
    );
    if (!confirmed) {
      return;
    }
    setError(false);
    setIsSubmitting(true);
    try {
      await withdrawProjectResponse(responseId);
      onWithdrawn();
    } catch {
      setError(true);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <Button
        variant="secondary"
        onClick={handleWithdraw}
        disabled={isSubmitting}
      >
        <X size={16} />
        Отозвать
      </Button>
      {error && (
        <span role="alert" className="form-error">
          Не удалось отозвать отклик. Повторите попытку.
        </span>
      )}
    </>
  );
}
