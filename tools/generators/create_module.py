"""Create and register a production-shaped PROM bounded-context module."""

from __future__ import annotations

import argparse
import importlib.util
import json
import keyword
import tomllib
import os
import shutil
import subprocess
import sys
import zlib
from dataclasses import dataclass, field
from pathlib import Path


ROOT = Path(os.getenv("PROM_GENERATOR_ROOT", Path(__file__).resolve().parents[2])).resolve()
SDK_SOURCE = Path(__file__).resolve().parents[2] / "packages" / "python" / "platform-sdk" / "src"
CONVENTION_SPEC = importlib.util.spec_from_file_location(
    "prom_module_conventions", SDK_SOURCE / "platform_sdk" / "modules.py"
)
if CONVENTION_SPEC is None or CONVENTION_SPEC.loader is None:
    raise RuntimeError("PROM module conventions are unavailable")
_conventions = importlib.util.module_from_spec(CONVENTION_SPEC)
CONVENTION_SPEC.loader.exec_module(_conventions)
module_access_permission = _conventions.module_access_permission
module_python_package = _conventions.module_python_package
module_token_audience = _conventions.module_token_audience
validate_module_id = _conventions.validate_module_id


def _render(value: str) -> str:
    return value.strip() + "\n"


@dataclass
class ChangeSet:
    root: Path
    dry_run: bool = False
    backups: dict[Path, bytes | dict[str, bytes] | None] = field(default_factory=dict)

    def remember(self, path: Path) -> None:
        if path not in self.backups:
            if path.is_dir():
                self.backups[path] = {
                    item.relative_to(path).as_posix(): item.read_bytes()
                    for item in path.rglob("*")
                    if item.is_file()
                }
            else:
                self.backups[path] = path.read_bytes() if path.exists() else None

    def write(self, path: Path, content: str) -> None:
        self.remember(path)
        if self.dry_run:
            print(f"CREATE {path.relative_to(self.root)}")
            return
        path.parent.mkdir(parents=True, exist_ok=True)
        if path.is_file() and b"\r\n" in path.read_bytes():
            content = content.replace("\n", "\r\n")
        self._atomic_write(path, content.encode("utf-8"))

    @staticmethod
    def _atomic_write(path: Path, payload: bytes) -> None:
        temporary = path.with_name(f".{path.name}.{os.getpid()}.prom-generator.tmp")
        try:
            temporary.write_bytes(payload)
            os.replace(temporary, path)
        finally:
            temporary.unlink(missing_ok=True)

    def replace(self, path: Path, old: str, new: str) -> None:
        payload = path.read_bytes()
        newline = "\r\n" if b"\r\n" in payload else "\n"
        old_bytes = old.replace("\n", newline).encode("utf-8")
        new_bytes = new.replace("\n", newline).encode("utf-8")
        if old_bytes not in payload:
            raise RuntimeError(f"Registration anchor missing in {path.relative_to(self.root)}")
        self.remember(path)
        if self.dry_run:
            print(f"EDIT   {path.relative_to(self.root)}")
            return
        self._atomic_write(path, payload.replace(old_bytes, new_bytes, 1))

    def rollback(self) -> None:
        if self.dry_run:
            return
        for path, content in reversed(list(self.backups.items())):
            if content is None:
                if path.is_dir():
                    shutil.rmtree(path, ignore_errors=True)
                else:
                    path.unlink(missing_ok=True)
            elif isinstance(content, bytes):
                path.parent.mkdir(parents=True, exist_ok=True)
                self._atomic_write(path, content)
            else:
                shutil.rmtree(path, ignore_errors=True)
                for relative, payload in content.items():
                    target = path / relative
                    target.parent.mkdir(parents=True, exist_ok=True)
                    self._atomic_write(target, payload)


def _validate_name(name: str) -> None:
    validate_module_id(name)
    if len(name) > 63 or name in {
        "api",
        "admin",
        "profile",
        "login",
        "my",
        "access",
        "app",
        "postgres",
        "prom-access",
        "project-showcase",
        "platform-sdk",
    }:
        raise ValueError(f"Reserved module name: {name}")


def _check_conflicts(name: str) -> None:
    package, _, variable, _ = _module_values(name)
    lock = ROOT / "uv.lock"
    distributions = (
        tomllib.loads(lock.read_text(encoding="utf-8")).get("package", []) if lock.is_file() else []
    )
    if (
        keyword.iskeyword(package)
        or package in sys.stdlib_module_names
        or importlib.util.find_spec(package) is not None
        or any(dist["name"].replace("-", "_") == package for dist in distributions)
        or any((ROOT / "apps").glob(f"*/backend/src/{package}"))
        or (ROOT / f"contracts/generated/src/{variable}.ts").exists()
        or (ROOT / f"contracts/openapi/{name}.openapi.json").exists()
    ):
        raise ValueError(f"Module conflicts with an existing package or contract: {package}")


def _module_values(name: str) -> tuple[str, str, str, int]:
    name = validate_module_id(name)
    package = module_python_package(name)
    component = "".join(part.title() for part in package.split("_"))
    variable = package.split("_")[0] + "".join(part.title() for part in package.split("_")[1:])
    port = 8100 + (zlib.crc32(name.encode("utf-8")) % 800)
    return package, component, variable, port


def _files(name: str) -> dict[Path, str]:
    package, component, variable, port = _module_values(name)
    module = Path("apps") / name
    permission = module_access_permission(name)
    registration = {
        "id": name,
        "title": component,
        "permission": permission,
        "audience": module_token_audience(name),
        "backendPackage": package,
        "backendService": f"{name}-backend",
        "backendPort": port,
        "gatewayPrefix": f"/api/{name}/v1/",
        "openapiFile": f"{name}.openapi.json",
        "generatedFile": f"{variable}.ts",
    }
    return {
        module / "README.md": _render(
            f"""
# {component}

Generated PROM bounded context. Domain behavior belongs in `backend/src/{package}/domain`;
transport adapters must call application use cases through an explicit unit of work.

Permission: `{permission}`. API prefix: `/api/{name}/v1/`.
"""
        ),
        module / "platform" / "registration.json": json.dumps(registration, indent=2) + "\n",
        module / "backend" / "src" / package / "__init__.py": f'"""PROM {component} module."""\n',
        module / "backend" / "src" / package / "config.py": _render(
            f"""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="{package.upper()}_", extra="ignore")
    database_url: str = "postgresql+psycopg://{package}:{package}@postgres:5432/{package}"
    access_jwks_url: str = "http://access-service:8002/.well-known/jwks.json"
    access_token_issuer: str = "prom-access"
    access_token_audience: str = "{module_token_audience(name)}"


settings = Settings()
"""
        ),
        module / "backend" / "src" / package / "database.py": _render(
            f"""
from collections.abc import Generator

from platform_sdk.database import DatabasePoolConfig, create_platform_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import settings


class Base(DeclarativeBase):
    pass


engine = create_platform_engine(settings.database_url, DatabasePoolConfig(application_name="prom-{name}-api"))
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_session() -> Generator[Session]:
    with SessionLocal() as session:
        try:
            yield session
        finally:
            if session.in_transaction():
                session.rollback()
"""
        ),
        module / "backend" / "src" / package / "security.py": _render(
            f'''
from functools import lru_cache
from typing import Annotated

from fastapi import Header, HTTPException, status
from platform_sdk.auth import CachedJwksVerifier, CurrentPrincipal

from .config import settings


@lru_cache(maxsize=1)
def _platform_verifier() -> CachedJwksVerifier:
    return CachedJwksVerifier(
        jwks_url=settings.access_jwks_url,
        audience=settings.access_token_audience,
        issuer=settings.access_token_issuer,
        cache_ttl_seconds=300,
        stale_if_error_seconds=3600,
        clock_skew_seconds=30,
    )


def require_module_access(
    authorization: Annotated[str | None, Header()] = None,
) -> CurrentPrincipal:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    try:
        principal = _platform_verifier().verify(authorization.split(" ", maxsplit=1)[1])
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid platform token") from exc
    if not principal.has_permission("{permission}"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Permission denied")
    return principal
'''
        ),
        module / "backend" / "src" / package / "bootstrap" / "__init__.py": "",
        module / "backend" / "src" / package / "bootstrap" / "app.py": _render(
            f"""
from fastapi import Depends, FastAPI
from platform_sdk.auth import CurrentPrincipal
from sqlalchemy import text
from sqlalchemy.orm import Session

from ..database import get_session
from ..security import require_module_access


def create_app() -> FastAPI:
    app = FastAPI(title="PROM {component}", version="1.0.0")

    @app.get("/api/v1/health/live", include_in_schema=False)
    @app.get("/health/live", tags=["health"])
    def live() -> dict[str, str]:
        return {{"status": "live"}}

    @app.get("/health/ready", tags=["health"])
    def ready(db: Session = Depends(get_session)) -> dict[str, str]:
        db.execute(text("SELECT 1"))
        return {{"status": "ready"}}

    @app.get("/api/v1/me", tags=["identity"])
    def me(principal: CurrentPrincipal = Depends(require_module_access)) -> dict[str, str]:
        return {{"user_id": principal.user_id, "module_id": "{name}"}}

    return app


app = create_app()
"""
        ),
        module / "backend" / "alembic.ini": _render(
            f"""
[alembic]
script_location = alembic
prepend_sys_path = src
sqlalchemy.url = postgresql+psycopg://{package}:{package}@localhost:5432/{package}
"""
        ),
        module / "backend" / "alembic" / "env.py": _render(
            f"""
from alembic import context
from sqlalchemy import engine_from_config, pool

from {package}.database import Base
from {package}.config import settings

target_metadata = Base.metadata
context.config.set_main_option("sqlalchemy.url", settings.database_url.replace("%", "%%"))


def run_migrations_offline() -> None:
    context.configure(url=context.config.get_main_option("sqlalchemy.url"), target_metadata=target_metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(context.config.get_section(context.config.config_ini_section) or {{}}, prefix="sqlalchemy.", poolclass=pool.NullPool)
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


run_migrations_offline() if context.is_offline_mode() else run_migrations_online()
"""
        ),
        module
        / "backend"
        / "alembic"
        / "script.py.mako": '"""${message}"""\n\nfrom alembic import op\nimport sqlalchemy as sa\n${imports if imports else ""}\n\nrevision = ${repr(up_revision)}\ndown_revision = ${repr(down_revision)}\n\n\ndef upgrade() -> None:\n    ${upgrades if upgrades else "pass"}\n\n\ndef downgrade() -> None:\n    ${downgrades if downgrades else "pass"}\n',
        module / "backend" / "alembic" / "versions" / "0001_initial.py": _render(
            f'''"""Initial {component} platform tables."""

from alembic import op

from {package}.database import Base

revision = "0001"
down_revision = None


def upgrade() -> None:
    Base.metadata.create_all(bind=op.get_bind())


def downgrade() -> None:
    pass
'''
        ),
        module / "backend" / "tests" / "test_health.py": _render(
            f"""
from fastapi.testclient import TestClient
from platform_sdk.auth import CurrentPrincipal

from {package}.bootstrap.app import create_app
from {package} import security


def test_liveness() -> None:
    assert TestClient(create_app()).get("/health/live").json() == {{"status": "live"}}


def test_module_endpoint_requires_the_canonical_access_permission(monkeypatch) -> None:
    class Verifier:
        def verify(self, _token: str) -> CurrentPrincipal:
            return CurrentPrincipal(
                user_id="user-1", external_subject=None, email=None, display_name=None,
                permissions=frozenset({{"{permission}"}}), audiences=frozenset({{"{module_token_audience(name)}"}}),
            )

    monkeypatch.setattr(security, "_platform_verifier", lambda: Verifier())
    client = TestClient(create_app())
    assert client.get("/api/v1/me").status_code == 401
    assert client.get("/api/v1/me", headers={{"Authorization": "Bearer valid"}}).json() == {{"user_id": "user-1", "module_id": "{name}"}}
"""
        ),
        module / "backend" / "tests" / "conftest.py": _render(
            """
import sys
from pathlib import Path

SRC = Path(__file__).resolve().parents[1] / "src"
if str(SRC) not in sys.path:
    sys.path.insert(0, str(SRC))
"""
        ),
        module / "backend" / "pyproject.toml": _render(
            f"""
[build-system]
requires = ["setuptools>=82"]
build-backend = "setuptools.build_meta"

[project]
name = "prom-{name}-backend"
version = "0.1.0"
requires-python = ">=3.14"
dependencies = [
  "alembic>=1.18,<2",
  "fastapi>=0.136,<0.137",
  "prom-platform-sdk>=0.1.0",
  "psycopg[binary]>=3.3,<4",
  "pydantic-settings>=2.13,<3",
  "sqlalchemy>=2.0,<3",
  "uvicorn[standard]>=0.41,<1",
]

[project.optional-dependencies]
dev = ["httpx2>=0.0.1", "pytest>=9,<10", "ruff>=0.15,<1"]

[tool.setuptools.packages.find]
where = ["src"]

[tool.deptry]
known_first_party = ["{package}"]
package_module_name_map = {{ prom-platform-sdk = "platform_sdk" }}
optional_dependencies_dev_groups = ["dev"]
# Alembic, the DB driver and Uvicorn are executed by the runtime rather than
# imported from application modules.  TestClient pulls httpx transitively;
# pytest and Ruff are runner/tool dependencies.
per_rule_ignores = {{ DEP002 = ["alembic", "psycopg", "uvicorn", "httpx2", "pytest", "ruff"] }}

[tool.uv.sources]
prom-platform-sdk = {{ workspace = true }}
"""
        ),
        module / "backend" / "Dockerfile": _render(
            f"""
FROM ghcr.io/astral-sh/uv:0.11.29 AS uv
FROM python:3.14.8-slim@sha256:f85c5697265c178cc6887276c55fe16cf3d14ca35c3df6a5eab3b360534a55d2 AS runtime
COPY --from=uv /uv /uvx /bin/
WORKDIR /workspace
ENV PATH="/workspace/.venv/bin:$PATH" UV_LINK_MODE=copy UV_COMPILE_BYTECODE=1 UV_HTTP_TIMEOUT=180
COPY pyproject.toml uv.lock ./
COPY packages/python/platform-sdk packages/python/platform-sdk
COPY apps apps
RUN --mount=type=cache,target=/root/.cache/uv uv sync --locked --no-dev --package prom-{name}-backend
WORKDIR /workspace/apps/{name}/backend
USER 65532
EXPOSE {port}
CMD ["python", "-m", "uvicorn", "{package}.bootstrap.app:app", "--host", "0.0.0.0", "--port", "{port}"]
"""
        ),
        module / "frontend" / "package.json": json.dumps(
            {
                "name": f"@prom/{name}-frontend",
                "private": True,
                "type": "module",
                "dependencies": {
                    "@prom/api-client": "0.1.0",
                    "@prom/platform-contracts": "0.1.0",
                    "@prom/layout": "0.1.0",
                    "@prom/ui": "0.1.0",
                },
                "peerDependencies": {"react": "19.2.7", "react-router-dom": "7.18.8"},
                "devDependencies": {"vitest": "4.1.9"},
            },
            indent=2,
        )
        + "\n",
        module / "frontend" / "manifest.ts": _render(
            f"""
import type {{ PlatformModuleManifest }} from "@prom/platform-contracts";

export const {variable}Manifest: PlatformModuleManifest = {{
  id: "{name}",
  title: "{component}",
  description: "PROM {component} module",
  basePath: "/{name}",
  routePrefixes: ["/{name}"],
  requiredPermissions: ["{permission}"],
  loadRoutes: () => import("./routes"),
  navigation: [
    {{
      id: "{name}",
      title: "{component}",
      path: "/{name}",
      requiredPermissions: ["{permission}"],
    }},
  ],
}};
"""
        ),
        module / "frontend" / "routes.tsx": _render(
            f"""
import {{ Route, Routes }} from "react-router-dom";
import {{ {component}Page }} from "./src/{component}Page";
import "@prom/ui/styles.css";

export default function {component}Routes() {{
  return (
    <Routes>
      <Route path="/{name}" element={{<{component}Page />}} />
    </Routes>
  );
}}
"""
        ),
        module / "frontend" / "src" / f"{component}Page.tsx": _render(
            f"""
import {{ useEffect, useState }} from "react";

import {{ Header }} from "@prom/layout";
import {{ Card }} from "@prom/ui/Card";
import {{ PageLayout }} from "@prom/ui/PageLayout";
import {{ {variable}Api }} from "../api/client";
import {{ {variable}QueryKeys }} from "../api/queryKeys";

export function {component}Page() {{
  const [moduleId, setModuleId] = useState<string | null>(null);

  const [failed, setFailed] = useState(false);
  useEffect(() => {{
    void {variable}Api
      .request<{{ module_id: string }}>("/me")
      .then((response) => setModuleId(response.module_id))
      .catch(() => setFailed(true));
  }}, []);

  return (
    <>
      <Header />
      <PageLayout title="{component}">
        <Card>
          <p
            role={{failed ? "alert" : "status"}}
            className={{failed ? "form-error" : "muted"}}
            data-query-key={{String({variable}QueryKeys.root[0])}}
          >
            {{failed
              ? "Не удалось подключиться к сервису. Обновите страницу."
              : moduleId
                ? `Сервис ${{moduleId}} подключён.`
                : "Проверяем подключение…"}}
          </p>
        </Card>
      </PageLayout>
    </>
  );
}}
"""
        ),
        module / "frontend" / "src" / f"{component}Page.test.tsx": _render(
            f"""
import {{ describe, expect, it }} from "vitest";
import {{ {component}Page }} from "./{component}Page";

describe("{component}Page", () => {{
  it("exports the example page", () =>
    expect({component}Page).toBeTypeOf("function"));
}});
"""
        ),
        module / "frontend" / "api" / "client.ts": _render(
            f"""
import {{ createApiClient, renewAccessToken }} from "@prom/api-client";

export const {variable}Api = createApiClient(
  "/api/{name}/v1", undefined, renewAccessToken,
);
"""
        ),
        module / "frontend" / "api" / "queryKeys.ts": (
            f'export const {variable}QueryKeys = {{\n  root: ["{name}"] as const,\n}};\n'
        ),
    }


def _register(change: ChangeSet, name: str, *, remove: bool = False) -> None:
    package, _, variable, port = _module_values(name)

    def update(path: str, marker: str, block: str) -> None:
        target = ROOT / path
        if remove:
            change.replace(target, block, "")
        else:
            change.replace(target, marker, block + marker)

    registry = "apps/platform-shell/src/app/modules/registry.ts"
    update(
        registry,
        "// Generated imports\n",
        f'import {{ {variable}Manifest }} from "../../../../{name}/frontend/manifest";\n',
    )
    update(registry, "  // Generated manifests\n", f"  {variable}Manifest,\n")
    location = f"""    set ${package}_backend http://{name}-backend:{port};
    location /api/{name}/v1/ {{
        rewrite ^/api/{name}/v1/(.*)$ /api/v1/$1 break;
        proxy_pass ${package}_backend;
        proxy_set_header Host $host;
        proxy_set_header X-Request-ID $prom_request_id;
    }}

"""
    update("apps/platform-shell/nginx.conf", "    # Generated routes\n", location)
    services = f"""  {name}-migrate:
    build:
      context: .
      dockerfile: apps/{name}/backend/Dockerfile
    profiles: ["tooling"]
    environment:
      {package.upper()}_DATABASE_URL: postgresql+psycopg://{package}:{package}@postgres:5432/{package}
    command: ["alembic", "upgrade", "head"]
    restart: "no"

  {name}-backend:
    build:
      context: .
      dockerfile: apps/{name}/backend/Dockerfile
    environment:
      {package.upper()}_DATABASE_URL: postgresql+psycopg://{package}:{package}@postgres:5432/{package}
      {package.upper()}_ACCESS_JWKS_URL: ${{{package.upper()}_ACCESS_JWKS_URL:-http://access-service:8002/.well-known/jwks.json}}
      {package.upper()}_ACCESS_TOKEN_ISSUER: ${{ACCESS_TOKEN_ISSUER:-prom-access}}
      {package.upper()}_ACCESS_TOKEN_AUDIENCE: {module_token_audience(name)}
    depends_on:
      postgres: {{ condition: service_healthy }}
      access-service: {{ condition: service_healthy }}
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:{port}/health/ready')"]
      interval: 10s
      timeout: 3s
      retries: 10

"""
    update("compose.yaml", "  # Generated services\n", services)

    path = ROOT / "contracts/generated/package.json"
    manifest = json.loads(path.read_text(encoding="utf-8"))
    exports = manifest["exports"]
    key = f"./{name}"
    if remove:
        del exports[key]
    elif key in exports:
        raise ValueError(f"Duplicate contract export: {name}")
    else:
        exports[key] = f"./src/{variable}.ts"
    change.write(path, json.dumps(manifest, indent=2) + "\n")


def _unregister(change: ChangeSet, name: str) -> None:
    _register(change, name, remove=True)
    _, _, variable, _ = _module_values(name)
    for path in (
        ROOT / f"contracts/openapi/{name}.openapi.json",
        ROOT / f"contracts/generated/src/{variable}.ts",
    ):
        change.remember(path)
        if change.dry_run:
            print(f"REMOVE {path.relative_to(ROOT)}")
        else:
            path.unlink(missing_ok=True)

    module_root = ROOT / "apps" / name
    change.remember(module_root)
    if change.dry_run:
        print(f"REMOVE {module_root.relative_to(ROOT)}")
    else:
        shutil.rmtree(module_root)


def check(name: str) -> int:
    required = list(_files(name))
    missing = [str(path) for path in required if not (ROOT / path).is_file()]
    registration = ROOT / "apps" / name / "platform" / "registration.json"
    if registration.is_file():
        values = json.loads(registration.read_text(encoding="utf-8"))
        needles = {
            ROOT
            / "apps/platform-shell/src/app/modules/registry.ts": f"../../../../{name}/frontend/manifest",
            ROOT / "apps" / name / "frontend" / "manifest.ts": str(values["permission"]),
            ROOT / "apps/platform-shell/nginx.conf": str(values["gatewayPrefix"]),
            ROOT / "compose.yaml": f"  {name}-backend:",
            ROOT / "contracts/generated/package.json": f'"./{name}"',
            ROOT
            / "apps"
            / name
            / "backend"
            / "src"
            / module_python_package(name)
            / "config.py": f'access_token_audience: str = "{module_token_audience(name)}"',
        }
        for path, needle in needles.items():
            if needle not in path.read_text(encoding="utf-8"):
                missing.append(f"registration {needle} in {path.relative_to(ROOT)}")
        for path in (
            ROOT / "contracts/openapi" / str(values["openapiFile"]),
            ROOT / "contracts/generated/src" / str(values["generatedFile"]),
        ):
            if not path.is_file():
                missing.append(str(path.relative_to(ROOT)))
    if missing:
        print("Module check failed:", *missing, sep="\n- ")
        return 1
    print(f"Module scaffold is complete and registered: {name}")
    return 0


def _tool(name: str) -> str:
    configured = os.getenv(f"PROM_{name.upper()}")
    if configured and Path(configured).is_file():
        return configured
    candidates = (f"{name}.cmd", f"{name}.exe", name) if os.name == "nt" else (name,)
    for candidate in candidates:
        if executable := shutil.which(candidate):
            return executable
    local = Path.home() / ".local" / "bin" / (f"{name}.exe" if os.name == "nt" else name)
    if local.is_file():
        return str(local)
    raise FileNotFoundError(f"Required tool is not available: {name}")


def _refresh_workspace(change: ChangeSet, name: str, *, remove: bool = False) -> None:
    if change.dry_run:
        print("RUN    uv lock")
        print("RUN    npm install --package-lock-only --ignore-scripts")
        if not remove:
            print("RUN    npm run generate:contracts")
        return
    if remove:
        if not os.getenv("PROM_GENERATOR_SKIP_TOOLCHAIN"):
            _run_tools(change, name, remove=True)
        return
    registration = json.loads(
        (ROOT / "apps" / name / "platform" / "registration.json").read_text(encoding="utf-8")
    )
    openapi_path = ROOT / "contracts/openapi" / str(registration["openapiFile"])
    generated_path = ROOT / "contracts/generated/src" / str(registration["generatedFile"])
    if os.getenv("PROM_GENERATOR_SKIP_TOOLCHAIN"):
        change.write(
            openapi_path,
            json.dumps(
                {
                    "openapi": "3.1.0",
                    "info": {"title": name, "version": "1.0.0"},
                    "paths": {},
                },
                indent=2,
            )
            + "\n",
        )
        change.write(
            generated_path,
            "// Generated smoke-test placeholder.\nexport interface paths {}\n",
        )
        return

    change.remember(openapi_path)
    change.remember(generated_path)
    _run_tools(change, name, remove=False)


def _run_tools(change: ChangeSet, name: str, *, remove: bool) -> None:
    lock = ROOT / "package-lock.json"
    for path in (ROOT / "uv.lock", lock):
        change.remember(path)
    if remove:
        # npm otherwise retains the deleted workspace as an extraneous entry.
        data = json.loads(lock.read_text(encoding="utf-8"))
        target = f"apps/{name}/frontend"
        packages = data["packages"]
        for key, entry in list(packages.items()):
            if (
                key == target
                or key.startswith(target + "/")
                or (entry.get("link") and entry.get("resolved") == target)
            ):
                del packages[key]
        change.write(lock, json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    else:
        for directory in ("contracts/openapi", "contracts/generated/src"):
            for path in (ROOT / directory).glob("*"):
                if path.is_file():
                    change.remember(path)
    commands = [
        ([_tool("uv"), "lock"], "uv lock"),
        (
            [_tool("npm"), "install", "--package-lock-only", "--ignore-scripts", "--no-audit"],
            "npm install",
        ),
    ]
    if not remove:
        commands.extend(
            [
                (
                    [_tool("uv"), "sync", "--locked", "--all-packages", "--all-extras"],
                    "workspace dependency sync",
                ),
                (
                    [
                        _tool("npm"),
                        "exec",
                        "--offline",
                        "--",
                        "prettier",
                        "--write",
                        f"apps/{name}/frontend",
                    ],
                    "frontend formatting",
                ),
                ([_tool("npm"), "run", "generate:contracts"], "contract generation"),
            ]
        )
    for command, label in commands:
        result = subprocess.run(
            command,
            cwd=ROOT,
            text=True,
            encoding="utf-8",
            errors="replace",
            capture_output=True,
            check=False,
        )
        if result.returncode:
            raise RuntimeError(f"{label} failed:\n{result.stderr or result.stdout}")


def create(name: str, *, dry_run: bool) -> int:
    module_root = ROOT / "apps" / name
    if module_root.exists():
        raise FileExistsError(f"Module already exists: {module_root}")
    _check_conflicts(name)
    change = ChangeSet(ROOT, dry_run=dry_run)
    try:
        change.remember(module_root)
        for relative, content in _files(name).items():
            change.write(ROOT / relative, content)
        _register(change, name)
        _refresh_workspace(change, name)
        if os.getenv("PROM_GENERATOR_INJECT_FAILURE"):
            raise RuntimeError("Injected generator failure")
    except BaseException:
        change.rollback()
        raise
    print(f"{'Would create' if dry_run else 'Created'} module scaffold: apps/{name}")
    print("Verify: uv lock && npm install --package-lock-only && npm run check:contracts")
    print(f"Verify: python tools/generators/create_module.py --check {name}")
    return 0


def remove(name: str, *, dry_run: bool) -> int:
    if not (ROOT / "apps" / name / "platform" / "registration.json").is_file():
        raise FileNotFoundError(f"Generated module registration not found: {name}")
    change = ChangeSet(ROOT, dry_run=dry_run)
    try:
        _unregister(change, name)
        _refresh_workspace(change, name, remove=True)
        if os.getenv("PROM_GENERATOR_INJECT_FAILURE"):
            raise RuntimeError("Injected generator failure")
    except BaseException:
        change.rollback()
        raise
    print(f"{'Would remove' if dry_run else 'Removed'} generated module: {name}")
    return 0


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument("name")
    operation = parser.add_mutually_exclusive_group()
    operation.add_argument("--check", action="store_true")
    operation.add_argument("--remove", action="store_true")
    parser.add_argument("--dry-run", action="store_true")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv or sys.argv[1:])
    _validate_name(args.name)
    if args.check:
        return check(args.name)
    if args.remove:
        return remove(args.name, dry_run=args.dry_run)
    return create(args.name, dry_run=args.dry_run)


if __name__ == "__main__":
    raise SystemExit(main())
