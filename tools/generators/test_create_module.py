from __future__ import annotations

import importlib.util
import os
import subprocess
import sys
from pathlib import Path


GENERATOR = Path(__file__).with_name("create_module.py")
ARCHITECTURE_CHECKER = Path(__file__).parents[1] / "architecture" / "check.py"


def _architecture_checker():
    spec = importlib.util.spec_from_file_location("architecture_check", ARCHITECTURE_CHECKER)
    assert spec and spec.loader
    checker = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(checker)
    return checker


def _workspace(root: Path) -> None:
    anchors = {
        "apps/platform-shell/src/app/modules/registry.ts": (
            "// Generated imports\nexport const platformModules = [\n  // Generated manifests\n];\n"
        ),
        "apps/access-service/src/access_service/application/catalog.py": "MODULES = {}\n",
        "apps/platform-shell/nginx.conf": "    # Generated routes\n",
        "compose.yaml": "services:\n  # Generated services\n",
        "contracts/generated/package.json": '{\n  "exports": {}\n}\n',
    }
    for relative, content in anchors.items():
        path = root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")


def _run(root: Path, *args: str, failure: bool = False) -> subprocess.CompletedProcess[str]:
    environment = {
        **os.environ,
        "PROM_GENERATOR_ROOT": str(root),
        "PROM_GENERATOR_SKIP_TOOLCHAIN": "1",
    }
    if failure:
        environment["PROM_GENERATOR_INJECT_FAILURE"] = "1"
    return subprocess.run(
        [sys.executable, str(GENERATOR), *args],
        check=False,
        text=True,
        encoding="utf-8",
        errors="replace",
        capture_output=True,
        env=environment,
    )


def _snapshot(root: Path) -> dict[str, bytes]:
    return {
        path.relative_to(root).as_posix(): path.read_bytes()
        for path in root.rglob("*")
        if path.is_file()
    }


def test_create_check_remove_restores_workspace(tmp_path: Path) -> None:
    _workspace(tmp_path)
    before = _snapshot(tmp_path)

    assert _run(tmp_path, "audit-sample-module", "--dry-run").returncode == 0
    assert _snapshot(tmp_path) == before
    assert _run(tmp_path, "audit-sample-module").returncode == 0
    assert _run(tmp_path, "audit-sample-module", "--check").returncode == 0
    assert (
        tmp_path / "apps/audit-sample-module/backend/alembic/versions/0001_initial.py"
    ).is_file()
    frontend = tmp_path / "apps/audit-sample-module/frontend"
    assert not (frontend / "src/theme.css").exists()
    assert "@prom/ui/styles.css" in (frontend / "routes.tsx").read_text(encoding="utf-8")
    page = next((frontend / "src").glob("*Page.tsx")).read_text(encoding="utf-8")
    assert "@prom/ui/Card" in page and "@prom/ui/PageLayout" in page
    assert "audit_sample_module:audit_sample_module@postgres:5432/audit_sample_module" in (
        tmp_path / "compose.yaml"
    ).read_text(encoding="utf-8")
    assert "audit-sample-module-db:" not in (tmp_path / "compose.yaml").read_text(encoding="utf-8")
    assert not (
        tmp_path / "apps/audit-sample-module/backend/src/audit_sample_module/platform_events.py"
    ).exists()
    assert '"react-router-dom": "7.18.8"' in (
        tmp_path / "apps/audit-sample-module/frontend/package.json"
    ).read_text(encoding="utf-8")
    assert "[tool.deptry]" in (
        tmp_path / "apps/audit-sample-module/backend/pyproject.toml"
    ).read_text(encoding="utf-8")
    registration = (tmp_path / "apps/audit-sample-module/platform/registration.json").read_text(
        encoding="utf-8"
    )
    assert '"permission": "audit_sample_module.access"' in registration
    assert '"audience": "audit-sample-module"' in registration
    assert '"/api/audit-sample-module/v1"' in (
        tmp_path / "apps/audit-sample-module/frontend/api/client.ts"
    ).read_text(encoding="utf-8")
    assert "rewrite ^/api/audit-sample-module/v1/(.*)$ /api/v1/$1 break;" in (
        tmp_path / "apps/platform-shell/nginx.conf"
    ).read_text(encoding="utf-8")
    assert "audit-sample-module" not in (
        tmp_path / "apps/access-service/src/access_service/application/catalog.py"
    ).read_text(encoding="utf-8")
    assert _run(tmp_path, "audit-sample-module", "--remove").returncode == 0
    assert _snapshot(tmp_path) == before


def test_generated_transport_adapter_is_not_treated_as_business_logic(tmp_path: Path) -> None:
    _workspace(tmp_path)
    assert _run(tmp_path, "audit-sample-module").returncode == 0
    checker = _architecture_checker()
    module = tmp_path / "apps" / "audit-sample-module"

    sources = checker.business_logic_sources(module)

    assert module / "backend" / "src" / "audit_sample_module" / "security.py" not in sources
    assert not any("bootstrap" in path.relative_to(module).parts for path in sources)
    assert (
        checker.assert_no_match(
            sources,
            r"^\s*(?:from\s+fastapi\b|import\s+fastapi\b)",
            "Business code imports FastAPI transport",
        )
        == []
    )


def test_failure_rolls_back_files_and_registrations(tmp_path: Path) -> None:
    _workspace(tmp_path)
    before = _snapshot(tmp_path)
    result = _run(tmp_path, "rollback-sample", failure=True)
    assert result.returncode != 0
    assert _snapshot(tmp_path) == before


def test_invalid_module_name_is_rejected(tmp_path: Path) -> None:
    _workspace(tmp_path)
    result = _run(tmp_path, "audit_sample")
    assert result.returncode != 0


def test_duplicate_module_is_rejected(tmp_path: Path) -> None:
    _workspace(tmp_path)
    assert _run(tmp_path, "audit-sample-module").returncode == 0
    duplicate = _run(tmp_path, "audit-sample-module")
    assert duplicate.returncode != 0


def test_two_modules_remove_in_either_order_and_rollback(tmp_path: Path) -> None:
    for first, last in (("audit-sample", "room-sample"), ("room-sample", "audit-sample")):
        _workspace(tmp_path)
        before = _snapshot(tmp_path)
        for module in ("audit-sample", "room-sample"):
            result = _run(tmp_path, module)
            assert result.returncode == 0, result.stderr
        both = _snapshot(tmp_path)
        assert _run(tmp_path, first, "--remove", failure=True).returncode != 0
        assert _snapshot(tmp_path) == both
        assert _run(tmp_path, first, "--remove").returncode == 0
        assert _run(tmp_path, last, "--check").returncode == 0
        for path in (
            "compose.yaml",
            "apps/platform-shell/nginx.conf",
            "contracts/generated/package.json",
            "apps/platform-shell/src/app/modules/registry.ts",
        ):
            content = (tmp_path / path).read_text(encoding="utf-8")
            assert last in content and first not in content
        assert _run(tmp_path, last, "--remove").returncode == 0
        assert _snapshot(tmp_path) == before


def test_rejects_stdlib_workspace_and_dependency_collisions(tmp_path: Path) -> None:
    _workspace(tmp_path)
    (tmp_path / "uv.lock").write_text('[[package]]\nname = "existing-lib"\n', encoding="utf-8")
    before = _snapshot(tmp_path)
    for name in ("json", "email", "class", "existing-lib", "platform-sdk", "project-showcase"):
        assert _run(tmp_path, name).returncode != 0
    assert _snapshot(tmp_path) == before
