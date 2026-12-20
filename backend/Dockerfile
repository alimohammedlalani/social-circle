FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PORT=10000

RUN addgroup --system app && adduser --system --ingroup app app

WORKDIR /app
COPY pyproject.toml alembic.ini ./
COPY backend ./backend
COPY alembic ./alembic
RUN pip install --upgrade pip && pip install . \
    && mkdir -p /app/data \
    && chown -R app:app /app

USER app
EXPOSE 10000

# Single worker (--workers 1) is REQUIRED because the WebSocket ConnectionHub and APScheduler run in-memory.
CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port ${PORT:-10000} --workers 1"]
