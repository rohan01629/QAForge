# QAForge

Enterprise AI-powered QA platform — KaneAI + HyperExecute clone.

QAForge helps QA teams generate test cases, Playwright automation scripts, and bug reports using AI, then execute Playwright projects in isolated Docker environments with real-time logs and artifact collection.

## Architecture

- **Monorepo:** Turborepo + pnpm workspaces
- **Frontend:** Next.js 15, TypeScript, Tailwind CSS, ShadCN UI, React Query
- **Backend:** NestJS, Prisma, PostgreSQL
- **Worker:** NestJS + BullMQ + Docker
- **AI:** Ollama (qwen2.5-coder, llama3, deepseek-coder)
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
│   └── shared/       # Shared types, enums, schemas
├── infrastructure/
│   └── docker/       # Docker images & scripts
└── docs/             # Architecture & ADRs
```

## Prerequisites

- Node.js >= 20
- pnpm >= 9
- Docker & Docker Compose
- (Optional) NVIDIA GPU for Ollama

## Quick Start

### 1. Clone and install

```bash
pnpm install
```

### 2. Environment setup

```bash
cp .env.example .env
# Edit .env with your secrets
```

### 3. Start infrastructure

```bash
pnpm docker:up
```

This starts PostgreSQL, Redis, and Ollama.

### 4. Pull Ollama models

```bash
docker exec qaforge-ollama ollama pull llama3
docker exec qaforge-ollama ollama pull qwen2.5-coder
docker exec qaforge-ollama ollama pull deepseek-coder
```

### 5. Database setup

```bash
pnpm db:generate
pnpm db:migrate
```

### 6. Run development servers

```bash
pnpm dev
```

| Service | URL |
|---------|-----|
| Web     | http://localhost:3000 |
| API     | http://localhost:3001/v1 |
| API Docs| http://localhost:3001/v1/docs (when implemented) |
| Worker  | http://localhost:3002/health |

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start all apps in development mode |
| `pnpm build` | Build all apps and packages |
| `pnpm lint` | Lint all packages |
| `pnpm typecheck` | Type-check all packages |
| `pnpm test` | Run tests |
| `pnpm docker:up` | Start Docker infrastructure |
| `pnpm docker:down` | Stop Docker infrastructure |
| `pnpm db:migrate` | Run Prisma migrations |
| `pnpm db:generate` | Generate Prisma client |

## Development Phases

| Phase | Focus | Status |
|-------|-------|--------|
| Phase 0 | Monorepo scaffolding | In progress |
| Phase 1 | KaneAI Clone (AI test generation) | Planned |
| Phase 2 | HyperExecute Clone (Docker execution) | Planned |

## License

Proprietary — Internal use only.
