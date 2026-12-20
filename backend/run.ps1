param(
  [ValidateSet('setup','run','test','lint','migrate','seed','reset')]
  [string]$Task = 'run'
)

$ErrorActionPreference = 'Stop'
$Root = $PSScriptRoot
$Py = Join-Path $Root '.venv\Scripts\python.exe'
$env:PYTHONPATH = Join-Path $Root 'backend'

if ($Task -eq 'setup') {
  if (-not (Test-Path $Py)) {
    py -3.12 -m venv (Join-Path $Root '.venv')
  }
  & $Py -m pip install --upgrade pip
  & $Py -m pip install -e "$Root[dev]"
  exit 0
}

if (-not (Test-Path $Py)) {
  throw 'Virtual environment not found. Run .\run.ps1 setup first.'
}

switch ($Task) {
  'run' {
    if (-not $env:LLM_MOCK) { $env:LLM_MOCK = '1' }
    & $Py -m uvicorn app.main:app --app-dir (Join-Path $Root 'backend') --reload
  }
  'test' {
    & $Py -m pytest -q
  }
  'lint' {
    & $Py -m ruff check backend
    & $Py -m mypy
    & $Py -m importlinter.cli
  }
  'migrate' {
    & $Py -m alembic upgrade head
  }
  'seed' {
    & $Py -m app.seed.seeder
  }
  'reset' {
    & $Py -m app.seed.reset
  }
}
