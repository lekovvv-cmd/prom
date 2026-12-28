# Local development

```powershell
.\dev.cmd up
.\dev.cmd status
.\dev.cmd test
.\dev.cmd architecture-check
```

`up` starts one PostgreSQL server, runs migrations and idempotent demo setup in
temporary containers, then starts the five runtime containers. Only the gateway
is exposed at `http://localhost:5173`.

```powershell
.\dev.cmd reset
```

`reset` removes local demo database and attachment volumes, then calls `up` to
restore a ready demo. Repeating `up` preserves existing demo changes. Open
`http://localhost:5173/`, choose a demo user, and enter code `000000`.

Use `./dev.sh` in Linux or WSL with Docker integration, or `.\dev.cmd` on
Windows. Default Compose project is `prom`. For isolated tests set both
`COMPOSE_PROJECT_NAME` and `PLATFORM_PORT` in the shell. Use `E2E_BASE_URL`
with that port for browser checks. Run `npm ci`, then
`npm exec --workspace=@prom/platform-shell playwright install chromium` and
`npm run test:e2e --workspace=@prom/platform-shell`. Tests write demo records.

## Troubleshooting

- If Docker is unavailable check `docker info` and the selected context.
- Inspect `docker compose ps -a` and `docker compose logs --tail 100` after
  startup errors. Verify `/healthz` and each internal `/health/ready`.
- For authentication errors check cookie origin, time, issuer, JWKS and the
  module id. Sign in again after RBAC changes.
- For an existing volume, changing an environment variable does not rotate a
  PostgreSQL password. Restore the original configuration before retrying.
- For contract drift sync the locked workspace and regenerate contracts.
- If the port is occupied choose another `PLATFORM_PORT`. Keep the original
  project name when upgrading so Compose reuses the correct volumes.

## Coverage

Run coverage from the repository root after installing the locked dependencies:

```powershell
uv sync --locked --all-packages --all-extras --group dev
$env:COVERAGE_SOURCE = "apps/projects/backend"
uv run --frozen coverage run -m pytest -q apps/projects/backend/tests
uv run --frozen coverage xml
uv run --frozen coverage html
uv run --frozen coverage report

npm ci
npm run test:coverage
```

For Access, use `apps/access-service` and its `tests` directory. SDK coverage uses
`packages/python/platform-sdk/src` with `packages/python/platform-sdk/tests`.
Each Python run replaces the previous measurement. Reports are written to
`coverage/`; frontend reports are in `apps/platform-shell/coverage/`.

Python coverage includes branches and unexecuted source files, including CLI
scripts; only tests and Alembic migrations are excluded. Frontend coverage
includes the shell, frontend packages, and every business module, including
untested files. Declaration files and test files are excluded. CI retains
XML/HTML Python reports and HTML/LCOV/frontend summaries for 14 days. The
business-module matrix discovers future backends automatically.

The initial Python floor is 65% combined line/branch coverage. Frontend floors
are 11% lines/statements, 9% functions, and 12% branches. These are regression
floors based on the measured repository, not target quality levels. Raise them
as behavioral tests improve coverage; do not lower them to accommodate a cleanup.

Coverage complements the PostgreSQL, contract, generator, and Playwright checks;
those checks still run separately. A low initial percentage identifies missing
tests and is not a reason to exclude production code from measurement.
