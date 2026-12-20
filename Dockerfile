# Stage 1: Build the React/Vite frontend with production defaults (VITE_DEMO_MODE=false, relative same-origin API/WS)
FROM node:22-alpine AS frontend-build

WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend ./
ARG VITE_DEMO_MODE=false
ENV VITE_DEMO_MODE=${VITE_DEMO_MODE}
RUN npm run build

# Stage 2: Single-service FastAPI + static SPA container
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PORT=10000

RUN addgroup --system app && adduser --system --ingroup app app

WORKDIR /app
COPY backend/pyproject.toml backend/alembic.ini ./
COPY backend/backend ./backend
COPY backend/alembic ./alembic
COPY --from=frontend-build /frontend/dist ./frontend/dist

RUN pip install --upgrade pip && pip install . \
    && mkdir -p /app/data \
    && chown -R app:app /app

USER app

EXPOSE 10000

# Single worker (--workers 1) is REQUIRED because the WebSocket ConnectionHub and APScheduler
# hold state in-process memory; running multiple workers would split rooms and duplicate jobs.
CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port ${PORT:-10000} --workers 1"]
