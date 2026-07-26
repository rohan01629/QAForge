# Phase 2 — Execution Engine

HyperExecute-inspired isolated test execution for Playwright and Selenium.

KaneAI (Phase 1) is unchanged. This module adds upload → queue → Docker worker → reports.

## Flow

1. User selects project + framework and uploads a ZIP
2. API validates ZIP, stores it under `storage/uploads/{jobId}/`
3. Job row created (`PENDING` → `QUEUED`) and enqueued on BullMQ (`qaforge-execution-jobs`)
4. Worker picks job, extracts ZIP, runs commands inside a Docker container from `frameworks.config.ts`
5. Logs stream over Redis pub/sub → SSE to the browser
6. Artifacts/reports collected under `storage/artifacts/{jobId}/`

## Framework config

All runner images and commands live in:

`packages/shared/src/config/frameworks.config.ts`

Add Cypress/Appium/etc. by extending that registry — no hardcoded runner logic in the worker.

## APIs

| Method | Path | Description |
|--------|------|-------------|
| GET | `/v1/execution/frameworks` | Framework catalog |
| POST | `/v1/projects/:projectId/executions` | Multipart ZIP upload + enqueue |
| GET | `/v1/projects/:projectId/executions` | History |
| GET | `/v1/executions/:jobId` | Details + report summary |
| GET | `/v1/executions/:jobId/logs` | Historical logs |
| GET | `/v1/executions/:jobId/logs/stream` | SSE live logs (`?access_token=` supported) |
| POST | `/v1/executions/:jobId/cancel` | Cancel |
| GET | `/v1/executions/:jobId/report/html` | Download HTML report |
| GET | `/v1/executions/:jobId/artifacts/:id/download` | Download artifact |

## Run locally

```bash
pnpm docker:up
pnpm db:push
pnpm db:generate
pnpm --filter @qaforge/shared build
pnpm dev:api
pnpm dev:worker
pnpm dev:web
```

Requirements:

- Docker Desktop running (worker mounts host workspace into containers)
- Redis (BullMQ + log bus)
- PostgreSQL

## ZIP validation

Depends on selected framework (from config):

- Playwright: `package.json` + tests/e2e folder + `playwright.config.*`
- Selenium Java: `pom.xml` + `src/test`
- Selenium Python: `requirements.txt` / `pyproject.toml` + tests
- Selenium JS/TS: `package.json` + tests

## Statuses

`PENDING` → `QUEUED` → `ASSIGNED` → `PREPARING` → `INSTALLING` → `RUNNING` → `COLLECTING` → `PASSED` | `FAILED` | `CANCELLED` | `TIMEOUT`

## UI

- `/executions` — Execution Center (form, live logs, history)
- `/executions/[jobId]` — Details, artifacts, cancel, report download
