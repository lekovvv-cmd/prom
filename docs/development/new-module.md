# Подключение модуля

Работайте в отдельной ветке с чистым деревом. Нужны Python 3.14, uv 0.11.29,
Node 24 и npm 11.8.0. Для Windows вместо `./dev.sh` используйте `.\dev.cmd`.
Ниже `documents` обозначает пример имени. Допустимы строчные латинские буквы,
цифры и дефисы. Не используйте имена пакетов Python, системных маршрутов и БД.

```bash
uv sync --locked --all-packages --all-extras --group dev
npm ci
./dev.sh create-module documents --dry-run
./dev.sh create-module documents
./dev.sh create-module documents --check
uv lock --check
npm run check:contracts
npm run typecheck
npm run test
npm run build:check
python3 tools/ci/discover_generated_modules.py
docker compose config --quiet
./dev.sh up
curl -fsS http://localhost:5173/api/documents/v1/health/live
```

Генератор создаёт `apps/documents`, манифест с ленивыми маршрутами, FastAPI,
Alembic, тесты, Dockerfile и `platform/registration.json`. Он добавляет записи
в реестр оболочки, Nginx, Compose, экспорты контрактов и обновляет lock-файлы.
При ошибке возвращает изменённые файлы. Состояние локального окружения Python
можно повторно синхронизировать командой выше. При `up` создаются отдельные
роль и БД, применяется миграция, запускается API. CI обнаруживает каталог
backend и дескриптор регистрации автоматически.

## Права доступа

Регистрация кода и выдача прав разделены. На каждом стенде администратор
однократно регистрирует модуль через Access API. Для локального демо войдите
как администратор и выполните в консоли браузера на том же origin следующий
запрос. В production используйте авторизованный клиент Access.

```js
const csrf = document.cookie.split("; ").find(x => x.startsWith("prom_csrf="))?.split("=")[1];
const response = await fetch("/api/access/v1/admin/modules", {
  method: "POST",
  headers: {"Content-Type": "application/json", "X-CSRF-Token": decodeURIComponent(csrf)},
  body: JSON.stringify({id: "documents", title: "Документы"})
});
console.log(response.status);
```

Ожидается 201. При 409 проверьте существующую запись через `GET /api/access/v1/admin/modules`.
После нового входа администратор видит сервис и может открыть `/documents`.
Для остальных пользователей создайте роль через `POST /api/access/v1/admin/roles`
с `module_id: "documents"` и `permissions: ["documents.access"]` и назначьте её
группе или пользователю, сохраняя прежние роли. Для имени с дефисом, например
`team-docs`, permission будет `team_docs.access`, а audience — `team-docs`.
Проверяйте 401 без токена, 403 без прав и 200 с правами на `/api/documents/v1/me`.

Перед внедрением задайте секреты БД и доступ к JWKS, добавьте доменные
миграции, политику объектов и интеграционные тесты. После изменений API выполните
`npm run generate:contracts`. Не меняйте сгенерированные типы вручную.

## Удаление

Сначала сохраните код и данные, отзовите назначения, остановите API. Удаление
стирает весь каталог модуля, включая ручные изменения.

```bash
./dev.sh create-module documents --remove
uv sync --locked --all-packages --all-extras --group dev
npm ci
npm run check:contracts
docker compose config --quiet
git diff --stat
./dev.sh up
```

Удаление из рабочей копии не меняет живой Access, БД или файлы. Для ранее
зарегистрированного сервиса подготовьте отдельную миграцию Access, которая
отзовёт его права, обновит версии сессий и удалит запись модуля. До этого
его id остаётся в аудиториях JWT. Не переиспользуйте старое имя с прежними
назначениями.
