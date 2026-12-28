# Обновление и восстановление

Архив Service Desk хранится в [legacy/service-desk](https://github.com/lekovvv-cmd/prom/tree/legacy/service-desk)
на коммите `497339cd0146417001479125beba5da0f25fca4d`. Ветка содержит код.
Базы и файлы нужно резервировать отдельно.

## Перед обновлением

На прежней версии зафиксируйте SHA, имя проекта Compose, список томов и настройки
секретов. Остановите запись на время работ. Сохраните все базы и оба хранилища
вложений вне репозитория. Пример для локального стенда в Bash, в каталоге
прежней версии, с внешним пустым каталогом `BACKUP`.

```bash
set -eu
: "${BACKUP:?set BACKUP outside this repository}"
umask 077
docker compose ps -a
docker compose stop platform-shell projects-worker service-desk-worker projects-backend service-desk-backend access-service
for db in prom_access project_showcase service_desk; do
  docker compose exec -T postgres pg_dump -U postgres -Fc "$db" > "$BACKUP/$db.dump"
  docker compose exec -T postgres pg_restore -l < "$BACKUP/$db.dump" >/dev/null
done
for service in projects service-desk; do
  docker compose cp "$service-backend:/workspace/backend/storage/$service" "$BACKUP/$service"
done
```

Сделайте контрольное восстановление на отдельном PostgreSQL. Сверьте UUID,
количество записей и хеши файлов. Используйте защищённое хранилище резервных копий.
Убедитесь, что адреса `analyst@utmn.ru` и `coordinator@utmn.ru` свободны для
демо-профилей с UUID, оканчивающимися на 004 и 005. При конфликте разберите
его вручную, не объединяйте пользователей по email.

## Переход на платформу

1. Сохраните прежний `COMPOSE_PROJECT_NAME` и пароли. Уберите из рабочего
   окружения `SERVICE_DESK_*` и старое значение `ACCESS_TOKEN_AUDIENCES`.
   По умолчанию используется `projects`. Дождитесь истечения ранее выданных JWT.
2. Выполните `git switch platform/utmn` и `git pull --ff-only origin platform/utmn`.
   Для локального демо выполните `./dev.sh up` или `.\dev.cmd up`. Для production
   следуйте [порядку релиза](deployment.md) без демо-данных.
3. Проверьте `docker compose ps`, `/healthz`, войдите заново, проверьте команды,
   отклики и скачивание вложений. Две миграции `202612280001` применяются
   независимо в Access и Projects. При сбое проверьте обе версии схемы, исправьте
   причину и повторите запуск до возобновления записи.

Старые контейнеры удалятся как orphan при запуске. База `service_desk` внутри
`postgres_data` и том `service_desk_storage` сохранятся. Не вызывайте `reset`,
`down -v` или очистку томов.

## Возврат

Остановите запись, сохраните текущее состояние отдельно и согласуйте перенос
изменений после обновления. Команда `git worktree add --detach ../previous 497339cd0146417001479125beba5da0f25fca4d`
создаёт копию без изменения архивной ветки. В ней задайте **новое** имя проекта
Compose и исходные пароли. Запустите только `docker compose up -d --wait postgres`.
В пустые базы восстановите по одному дампу командой
`docker compose exec -T postgres pg_restore -U postgres --exit-on-error -d prom_access < "$BACKUP/prom_access.dump"`
и аналогично для двух других баз. До запуска приложений верните содержимое
обоих каталогов в соответствующие новые тома, восстановите права на файлы.
Проверьте версии Alembic и запустите старую версию на свободном порту.
Переключайте трафик только после сверки данных и прав. Откат одной версии
кода или `alembic downgrade` не восстановит старые назначения ролей.

## Backup checklist

- record image SHA, Alembic head, PostgreSQL version, UTC timestamp, and module;
- use a least-privileged backup identity;
- encrypt in transit and at rest;
- keep a copy outside the primary failure domain;
- verify dump size and checksum;
- alert on missing or unusually small backups;
- never include `.env` files or plaintext secret exports.

## Restore drill

1. Provision isolated PostgreSQL and private object storage.
2. Restore the database without application writers.
3. Restore module objects and compare metadata keys/checksums.
4. Run `alembic current`, then forward migrations for the target image.
5. Verify readiness, attachment authorization, outbox backlog, and
   representative read/write scenarios.
6. Record recovery time and manual steps.

A backup is valid only after a successful restore drill. Quarantined or
rejected objects must not become available during restore. Never use
`docker compose down --volumes`, `reset`, schema recreation, or demo seeds as
a production recovery method.
