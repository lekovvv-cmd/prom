# Платформа ШПИУ ТюмГУ

[Дизайн-система ШПИУ](docs/design-system.md) · Общие правила для ПРОМ и новых модулей.


Действующий модуль ПРОМ (Projects) объединяет витрину, отклики, команды,
задачи, отчёты, вложения и статистику. Предыдущая реализация Service Desk
сохранена в [архивной ветке legacy/service-desk](https://github.com/lekovvv-cmd/prom/tree/legacy/service-desk).

## Первый запуск

Установите Docker с Compose v2. В корне клона выполните одну команду.

- Windows — `.\dev.cmd up`
- Linux или WSL с интеграцией Docker Desktop — `./dev.sh up`

Откройте [платформу](http://localhost:5173/). Для другого порта задайте
`PLATFORM_PORT`. При одном доступном модуле вход сразу открывает его витрину.
При нескольких сервисах появятся выбор и переключатель.

| Демо-роль | Email |
| --- | --- |
| Сотрудник | employee@utmn.ru |
| Руководитель проектов | project.manager@utmn.ru |
| Администратор платформы | admin@utmn.ru |

Демо-форма подставляет код `000000`. В production этот вход отключён.
До внедрения нужна интеграция с провайдером учётных записей университета.

## Устройство

| Контейнер | Назначение |
| --- | --- |
| `postgres` | Независимые базы `prom_access` и `project_showcase` |
| `access-service` | Пользователи, группы, RBAC, сессии, JWT и JWKS |
| `projects-backend` | API ПРОМа и метаданные вложений |
| `projects-worker` | Обработка outbox и очистка файлов |
| `platform-shell` | React, ленивые маршруты и Nginx |

Постоянно работают пять контейнеров. Миграции и демо-данные выполняются
одноразовыми заданиями. Шлюз публикует `/api/access/v1/`, `/api/projects/v1/`,
`/.well-known/jwks.json` и `/healthz`. Схемы API хранятся в `contracts/openapi`,
типы TypeScript в `contracts/generated`.

## Эксплуатация

Перед обновлением существующего стенда прочитайте [инструкцию обновления и
восстановления](docs/operations/backups.md). Команда `down` сохраняет тома.
Команда `reset` уничтожает локальные данные, используйте её только на одноразовых стендах.

- [Локальные проверки и устранение ошибок](docs/development/local-development.md)
- [Подключение нового модуля](docs/development/new-module.md)
- [Архитектура](docs/architecture/overview.md) и [ADR](docs/adr/)
- [Авторизация](docs/architecture/auth-and-rbac.md) и [владение данными](docs/architecture/data-ownership.md)
- [Развёртывание](docs/operations/deployment.md) и [настройка секретов](docs/operations/secrets.md)
