.PHONY: run test lint migrate seed reset

run:
	uvicorn app.main:app --app-dir backend --reload

test:
	pytest

lint:
	ruff check backend && mypy && lint-imports

migrate:
	alembic upgrade head

seed:
	python -m app.seed.seeder

reset:
	python -m app.seed.reset
