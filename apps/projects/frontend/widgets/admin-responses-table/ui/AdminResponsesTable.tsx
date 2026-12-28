import { AttachmentList } from "../../../entities/attachment/ui/AttachmentList";
import { splitCompetencies } from "../../../entities/competency/lib/competencies";
import type { ProjectResponse } from "../../../entities/project-response/model/types";
import { ResponseStatusBadge } from "../../../entities/project-response/ui/ResponseStatusBadge";
import { DeleteProjectResponseButton } from "../../../features/delete-project-response/ui/DeleteProjectResponseButton";
import { ResponseStatusSelect } from "../../../features/update-response-status/ui/ResponseStatusSelect";
import { formatDateTime } from "@prom/utils/date";
import { EmptyState } from "@prom/ui/EmptyState";
import { Table } from "@prom/ui/Table";

export function AdminResponsesTable({
  responses,
  onUpdated,
}: {
  responses: ProjectResponse[];
  onUpdated: () => void;
}) {
  if (responses.length === 0) {
    return (
      <EmptyState
        title="Откликов нет"
        text="Новые отклики появятся после отправки формы сотрудником."
      />
    );
  }

  return (
    <Table>
      <table className="records-table">
        <thead>
          <tr>
            <th>Проект</th>
            <th>Сотрудник</th>
            <th>Комментарий</th>
            <th>Компетенции</th>
            <th>Файлы</th>
            <th>Статус</th>
            <th>Действия</th>
            <th>Дата</th>
          </tr>
        </thead>
        <tbody>
          {responses.map((response) => (
            <tr key={response.id}>
              <td data-label="Проект">{response.project_title}</td>
              <td data-label="Сотрудник">
                <strong>{response.full_name}</strong>
                <span>{response.email}</span>
              </td>
              <td data-label="Комментарий">
                {response.comment ?? "Без комментария"}
              </td>
              <td data-label="Компетенции">
                <div className="competency-inline">
                  {!response.competencies && "—"}
                  {splitCompetencies(response.competencies).map(
                    (competency) => (
                      <span className="chip" key={competency}>
                        {competency}
                      </span>
                    ),
                  )}
                </div>
              </td>
              <td data-label="Файлы">
                {response.attachments.length > 0 ? (
                  <AttachmentList attachments={response.attachments} />
                ) : (
                  "—"
                )}
              </td>
              <td data-label="Статус">
                <ResponseStatusBadge status={response.status} />
              </td>
              <td data-label="Действия">
                <div className="table-actions">
                  <ResponseStatusSelect
                    hideWhenFinal
                    responseId={response.id}
                    value={response.status}
                    onUpdated={onUpdated}
                  />
                  <DeleteProjectResponseButton
                    responseId={response.id}
                    onDeleted={onUpdated}
                  />
                </div>
              </td>
              <td data-label="Дата">{formatDateTime(response.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Table>
  );
}
