FROM python:3.14.8-slim@sha256:f85c5697265c178cc6887276c55fe16cf3d14ca35c3df6a5eab3b360534a55d2 AS builder

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/workspace/.venv/bin:$PATH" \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_HTTP_TIMEOUT=180 \
    UV_PYTHON_DOWNLOADS=0

COPY --from=ghcr.io/astral-sh/uv:0.11.29 /uv /uvx /bin/

WORKDIR /workspace

COPY pyproject.toml uv.lock ./
COPY packages/python/platform-sdk packages/python/platform-sdk
COPY apps apps

RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-dev --package prom-access-service --no-editable

FROM builder AS test
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --package prom-access-service --extra dev --no-editable
WORKDIR /workspace/apps/access-service
CMD ["python", "-m", "pytest", "-q"]

FROM python:3.14.8-slim@sha256:f85c5697265c178cc6887276c55fe16cf3d14ca35c3df6a5eab3b360534a55d2 AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/workspace/.venv/bin:$PATH"

COPY --from=builder /workspace/.venv /workspace/.venv
COPY --from=builder /workspace/apps/access-service /workspace/backend

RUN /usr/local/bin/python -m pip uninstall --yes pip \
    && addgroup --system app && adduser --system --ingroup app app \
    && chown -R app:app /workspace/backend

WORKDIR /workspace/backend
USER app
EXPOSE 8002
HEALTHCHECK --interval=10s --timeout=3s --retries=10 CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8002/health/ready', timeout=2)"]
CMD ["python", "-m", "uvicorn", "access_service.bootstrap.app:app", "--host", "0.0.0.0", "--port", "8002"]
