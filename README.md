# QAForge

Enterprise AI-powered QA platform — KaneAI + HyperExecute clone.

QAForge helps QA teams generate test cases, multi-tool automation scripts (Playwright, Selenium), and bug reports using AI, then execute Playwright projects in isolated Docker environments with real-time logs and artifact collection.

## Architecture

- **Monorepo:** Turborepo + pnpm workspaces
- **Frontend:** Next.js 15, TypeScript, Tailwind CSS, ShadCN UI, React Query
- **Backend:** NestJS, Prisma, PostgreSQL
- **Worker:** NestJS + BullMQ + Docker
- **AI:** Groq / Gemini / Ollama (qwen2.5-coder, llama3, deepseek-coder)
- **Queue:** Redis + BullMQ

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for the full architecture document.

## Project Structure

```
QAForge/
├── apps/
│   ├── web/          # Next.js 15 frontend
│   ├── api/          # NestJS REST API
│   └── worker/       # Execution worker
├── packages/
│   └── shared/       # Shared types, enums, schemas, automation config
├── infrastructure/
│   └── docker/       # Docker images & scripts
└── docs/             # Architecture & ADRs
```

## Prerequisites

- Node.js >= 20
- pnpm >= 9
- Docker & Docker Compose
- (Optional) NVIDIA GPU for Ollama
- (Recommended) `GROQ_API_KEY` in `.env` for fast cloud AI

## Quick Start

### 1. Clone and install

```bash
pnpm install
```

### 2. Environment setup

```bash
cp .env.example .env
# Edit .env — set GROQ_API_KEY, DATABASE_URL, etc.
```

### 3. Start infrastructure

```bash
pnpm docker:up
```

This starts PostgreSQL, Redis, and Ollama.

### 4. Pull Ollama models (optional local fallback)

```bash
docker exec qaforge-ollama ollama pull llama3
docker exec qaforge-ollama ollama pull qwen2.5-coder
docker exec qaforge-ollama ollama pull deepseek-coder
```

### 5. Database setup

```bash
pnpm db:generate
pnpm db:push
pnpm db:seed
```

### 6. Run development servers

```bash
pnpm dev:api   # API on http://localhost:3001/v1
pnpm dev:web   # Web on http://localhost:3000
```

| Service | URL |
|---------|-----|
| Web     | http://localhost:3000/ai |
| API     | http://localhost:3001/v1 |
| Prisma Studio | `pnpm --filter @qaforge/api exec prisma studio` → http://localhost:5555 |

## Phase 1 — KaneAI (AI Studio)

### Features

1. **Test case generation** from user story + acceptance criteria (auto or custom count 1–200)
2. **Multi-tool automation script generation** — Playwright or Selenium in multiple languages
3. **Script generation from saved test cases** (Playwright, per selected test case)
4. **AI history** with persisted results

### Supported automation tools

Configured centrally in `packages/shared/src/config/automationTools.config.ts`:

| Tool | Languages |
|------|-----------|
| **Playwright** | TypeScript, JavaScript, Python, Java, C# |
| **Selenium** | Java, Python, JavaScript, TypeScript, C#, Ruby, PHP |

Future tools (Cypress, Appium, WebdriverIO, etc.) are added only to this config file.

### API — Generate automation script

```http
POST /v1/projects/{projectId}/ai/generate-script
Content-Type: application/json

{
  "tool": "playwright",
  "language": "typescript",
  "testCases": [
    {
      "testCaseId": "TC-001",
      "title": "Add item to cart",
      "precondition": "User is logged in",
      "steps": ["Open product", "Click Add to Cart"],
      "expectedResult": "Cart badge shows 1",
      "testData": "{\"sku\":\"ABC-001\"}"
    }
  ]
}
```

Scripts are generated **only from test cases** — not from user stories.

### UI — AI Studio tabs

1. **Generate Test Cases** — user story + acceptance criteria → test cases
2. **Automation Scripts** — select project test cases OR paste manual cases → multi-tool scripts
3. **History** — all AI generations

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev:web` | Start Next.js frontend |
| `pnpm dev:api` | Start NestJS API |
| `pnpm build` | Build all apps and packages |
| `pnpm test` | Run tests (shared package: vitest) |
| `pnpm docker:up` | Start Docker infrastructure |
| `pnpm docker:down` | Stop Docker infrastructure |
| `pnpm db:push` | Sync Prisma schema to database |
| `pnpm db:generate` | Generate Prisma client |

## Development Phases

| Phase | Focus | Status |
|-------|-------|--------|
| Phase 0 | Monorepo scaffolding | Complete |
| Phase 1 | KaneAI Clone (AI test + script generation) | In progress |
| Phase 2 | HyperExecute Clone (Docker execution) | Planned |

## License

Proprietary — Internal use only.
