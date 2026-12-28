import { useState } from "react";
import { Button } from "@prom/ui/Button";
import { uploadFiles } from "../lib/uploadFiles";

export function RetryAttachments({
  message,
  files,
  upload,
  onDone,
}: {
  message: string;
  files: File[];
  upload: (file: File) => Promise<unknown>;
  onDone: () => void;
}) {
  const [pending, setPending] = useState(files);
  const [busy, setBusy] = useState(false);
  async function retry() {
    setBusy(true);
    try {
      const remaining = await uploadFiles(pending, upload);
      if (!remaining.length) onDone();
      else setPending(remaining);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="form-panel">
      <strong>{message}</strong>
      <p role="alert" className="form-error">
        Не удалось прикрепить {pending.map((file) => file.name).join(", ")}.
      </p>
      <Button disabled={busy} onClick={() => void retry()}>
        {busy ? "Загружаем…" : "Повторить загрузку"}
      </Button>
      <Button variant="secondary" disabled={busy} onClick={onDone}>
        Продолжить без этих файлов
      </Button>
    </section>
  );
}
