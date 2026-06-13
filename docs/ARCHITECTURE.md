# QAForge — Enterprise Architecture Document

**Version:** 1.0  
**Status:** Architecture Baseline  
**Authors:** Platform Architecture Team  
**Last Updated:** 2026-06-13  

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Technology Decisions](#2-technology-decisions)
3. [High-Level Architecture](#3-high-level-architecture)
4. [Low-Level Architecture](#4-low-level-architecture)
5. [Microservice Boundaries](#5-microservice-boundaries)
6. [Folder Structure](#6-folder-structure)
7. [Database Schema](#7-database-schema)
8. [API Design](#8-api-design)
9. [Redis Queue Design](#9-redis-queue-design)
10. [Docker Architecture](#10-docker-architecture)
11. [Worker Architecture](#11-worker-architecture)
12. [Security Architecture](#12-security-architecture)
13. [Deployment Architecture](#13-deployment-architecture)
14. [Sequence Diagrams](#14-sequence-diagrams)
15. [Non-Functional Requirements](#15-non-functional-requirements)
16. [Development Roadmap](#16-development-roadmap)
17. [Sprint Plan](#17-sprint-plan)
18. [Milestone Plan](#18-milestone-plan)
19. [Risks & Mitigations](#19-risks--mitigations)
20. [Future Evolution (TestMuAI / LambdaTest Path)](#20-future-evolution)

---

## 1. Executive Summary

**QAForge** is an internal, AI-powered quality assurance platform composed of two major product surfaces:

| Phase | Product Surface | Primary Capability |
|-------|-----------------|-------------------|
| **Phase 1** | KaneAI Clone | AI-assisted test design: user stories → test cases → Playwright scripts → bug reports |
| **Phase 2** | HyperExecute Clone | Isolated, scalable Playwright execution with real-time logs and artifact collection |

The platform is designed as a **modular monorepo** that can evolve into independently deployable microservices without a rewrite. Phase 1 delivers immediate QA productivity gains; Phase 2 delivers execution infrastructure that becomes the foundation for a future cloud testing competitor.

### Design Principles

- **Clean Architecture** — Domain logic isolated from frameworks (NestJS, Prisma, BullMQ, Docker)
- **Domain-Driven Design (DDD)** — Bounded contexts: Identity, AI Generation, Test Design, Execution, Reporting
- **Repository Pattern** — Persistence abstracted behind interfaces; swappable storage backends
- **SOLID** — Single-responsibility services, interface segregation for AI providers and storage
- **Horizontal Scalability** — Stateless API + queue-driven workers + containerized executors
- **Security by Default** — JWT auth, RBAC, sandboxed execution, secrets isolation

---

## 2. Technology Decisions

| Layer | Choice | Rationale |
|-------|--------|-----------|
| **Frontend** | Next.js 15 (App Router) | SSR/SSG for dashboard SEO, React Server Components for performance, mature ecosystem |
| **UI** | Tailwind CSS + ShadCN UI | Consistent design system, accessible components, rapid iteration |
| **Client State** | TanStack React Query | Server-state caching, optimistic updates, SSE/WebSocket integration |
| **Backend** | NestJS | Enterprise DI, modular architecture, guards/interceptors, OpenAPI, aligns with Clean Architecture |
| **Database** | PostgreSQL 16 | ACID, JSONB for flexible AI payloads, strong indexing, enterprise standard |
| **ORM** | Prisma | Type-safe queries, migrations, excellent DX in TypeScript monorepos |
| **Queue** | Redis 7 + BullMQ | Reliable job queues, delayed jobs, rate limiting, priority queues, horizontal workers |
| **AI Runtime** | Ollama (self-hosted) | No external API dependency, data sovereignty, multi-model routing |
| **AI Models** | qwen2.5-coder, llama3, deepseek-coder | Code generation (qwen/deepseek), reasoning/narrative (llama3) |
| **Execution** | Docker | Process isolation, reproducible environments, future K8s migration path |
| **Test Framework** | Playwright | Cross-browser, traces/videos, industry standard |
| **Storage (Phase 1)** | Local filesystem | Simplicity for MVP; abstracted via StorageProvider interface |
| **Storage (Future)** | MinIO → AWS S3 | S3-compatible API; zero code change with adapter swap |
| **Auth** | JWT (access + refresh) | Stateless API scaling; refresh token rotation in DB |
| **Real-time** | SSE (logs) + WebSocket (optional Phase 2+) | SSE simpler for log streaming; WS for bidirectional control later |
| **Monorepo** | Turborepo + pnpm workspaces | Shared types, parallel builds, cache-friendly CI |

### Why Modular Monolith First (Not Microservices Day 1)

- Faster Phase 1 delivery with shared domain models
- Clear **bounded context modules** inside NestJS map 1:1 to future service extractions
- Extract to microservices when independent scaling/migration is proven (Execution Worker first)

---

## 3. High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENTS                                         │
│         Browser (Next.js Web App)  │  Future: CLI / CI Plugins / Webhooks   │
└───────────────────────────────────┬─────────────────────────────────────────┘
                                    │ HTTPS
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         INGRESS / API GATEWAY (Future)                       │
│                    Rate Limiting │ TLS │ WAF │ Request ID                    │
└───────────────────────────────────┬─────────────────────────────────────────┘
                                    │
          ┌─────────────────────────┼─────────────────────────┐
          ▼                         ▼                         ▼
┌──────────────────┐   ┌──────────────────┐   ┌──────────────────────────┐
│   Web App        │   │   API Service    │   │   Real-time Gateway      │
│   (Next.js 15)   │   │   (NestJS)       │   │   (SSE Log Stream)       │
│                  │   │                  │   │                          │
│ • Dashboard      │   │ • REST API       │   │ • /executions/:id/stream │
│ • AI Workflows   │   │ • Auth (JWT)     │   │ • Redis Pub/Sub bridge   │
│ • Execution UI   │   │ • File Upload    │   └──────────────────────────┘
└──────────────────┘   └────────┬─────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        ▼                       ▼                       ▼
┌───────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  PostgreSQL   │     │     Redis       │     │  Ollama Server  │
│               │     │                 │     │                 │
│ • Users       │     │ • BullMQ Queues │     │ • qwen2.5-coder │
│ • Projects    │     │ • Job State     │     │ • llama3        │
│ • AI History  │     │ • Log Pub/Sub   │     │ • deepseek-coder│
│ • Executions  │     │ • Rate Limits   │     └─────────────────┘
└───────────────┘     └────────┬────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │  Execution Workers  │
                    │  (NestJS / Node)    │
                    │                     │
                    │ • Poll BullMQ       │
                    │ • Spawn Docker      │
                    │ • Stream Logs       │
                    │ • Collect Artifacts │
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │  Docker Engine      │
                    │  (Playwright Runner)│
                    │                     │
                    │ • Isolated network  │
                    │ • Resource limits   │
                    │ • Ephemeral FS      │
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │  Artifact Storage   │
                    │  (Local → MinIO/S3) │
                    └─────────────────────┘
```

### Data Flow Summary

1. **AI Path:** User → Web → API → Ollama → Persist `ai_requests` + derived entities → Response
2. **Execution Path:** User uploads ZIP → API stores artifact → Enqueue job → Worker → Docker → Logs via Redis → Artifacts to storage → Report in DB
3. **Observability Path:** All services emit structured JSON logs with `correlationId` / `executionId`

---

## 4. Low-Level Architecture

### 4.1 Backend Layered Architecture (Clean Architecture)

```
┌─────────────────────────────────────────────────────────────┐
│ Presentation Layer (NestJS Controllers, DTOs, Guards)       │
├─────────────────────────────────────────────────────────────┤
│ Application Layer (Use Cases / Command & Query Handlers)    │
│  • GenerateTestCasesUseCase                                 │
│  • GeneratePlaywrightScriptUseCase                          │
│  • SubmitExecutionJobUseCase                                │
│  • StreamExecutionLogsQuery                                 │
├─────────────────────────────────────────────────────────────┤
│ Domain Layer (Entities, Value Objects, Domain Services)     │
│  • TestCase, ExecutionJob, AiRequest, Project               │
│  • JobStatus enum, Severity, Priority value objects         │
│  • IAiProvider, IStorageProvider (ports)                    │
├─────────────────────────────────────────────────────────────┤
│ Infrastructure Layer (Adapters)                             │
│  • PrismaUserRepository, PrismaExecutionRepository          │
│  • OllamaAiProvider, LocalStorageProvider                   │
│  • BullMqJobQueue, DockerExecutor, RedisLogPublisher        │
└─────────────────────────────────────────────────────────────┘
```

### 4.2 Frontend Architecture

```
apps/web/
├── app/                    # Next.js App Router
│   ├── (auth)/             # Login, register
│   ├── (dashboard)/        # Protected routes
│   │   ├── projects/
│   │   ├── ai/               # Test case & script generation
│   │   ├── executions/       # Run history & live logs
│   │   └── reports/
│   └── api/                  # BFF routes (optional proxy)
├── components/
│   ├── ui/                   # ShadCN primitives
│   └── features/             # Domain components
├── lib/
│   ├── api-client/           # Typed REST client
│   ├── hooks/                # React Query hooks
│   └── stores/               # Minimal client state (auth token)
└── types/                    # Re-export from @qaforge/shared
```

### 4.3 AI Pipeline Internal Flow

```
UserStoryInput
    → PromptBuilder (template + acceptance criteria normalization)
    → ModelRouter (task type → model selection)
    → OllamaClient (streaming optional)
    → ResponseParser (JSON schema validation via Zod)
    → Persistence (ai_requests + test_cases / generated_scripts)
    → AuditLog
```

**Model Routing Strategy:**

| Task | Primary Model | Fallback |
|------|---------------|----------|
| Test case generation | llama3 | qwen2.5-coder |
| Playwright TypeScript | qwen2.5-coder | deepseek-coder |
| Bug report generation | llama3 | qwen2.5-coder |
| Code review / fix suggestions | deepseek-coder | qwen2.5-coder |

---

## 5. Microservice Boundaries

### Phase 1–2: Modular Monolith Modules

| Module | Bounded Context | Owns | Future Service |
|--------|-----------------|------|----------------|
| `identity` | Authentication & Authorization | users, sessions, roles | `auth-service` |
| `projects` | Project/workspace management | projects, memberships | `project-service` |
| `ai-generation` | AI workflows | ai_requests, prompts, model config | `ai-service` |
| `test-design` | Test artifacts | test_cases, generated_scripts | merged with ai-service or standalone |
| `execution` | Job orchestration | execution_jobs, queue dispatch | `execution-orchestrator` |
| `worker` | Container lifecycle | Docker ops, log capture | `execution-worker` (separate deployable) |
| `reporting` | Results aggregation | execution_reports, artifacts metadata | `report-service` |
| `storage` | Blob management | ZIP uploads, HTML reports, media | `artifact-service` |

### Extraction Order (Post Phase 2)

1. **Execution Worker** — CPU/memory heavy; scale independently
2. **AI Generation Service** — GPU-bound Ollama cluster
3. **Real-time Gateway** — SSE/WebSocket fan-out
4. **API Gateway** — Auth termination, rate limits

### Inter-Module Communication Rules

- **Synchronous:** In-process via NestJS module exports (Phase 1–2)
- **Asynchronous:** BullMQ for execution; domain events via Redis Pub/Sub
- **Future:** gRPC or REST between extracted services; keep `@qaforge/shared` contracts

---

## 6. Folder Structure

```
QAForge/
├── apps/
│   ├── web/                          # Next.js 15 frontend
│   │   ├── app/
│   │   ├── components/
│   │   ├── lib/
│   │   ├── public/
│   │   ├── next.config.ts
│   │   ├── tailwind.config.ts
│   │   └── package.json
│   │
│   ├── api/                          # NestJS REST API
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   ├── app.module.ts
│   │   │   ├── modules/
│   │   │   │   ├── identity/
│   │   │   │   ├── projects/
│   │   │   │   ├── ai-generation/
│   │   │   │   ├── test-design/
│   │   │   │   ├── execution/
│   │   │   │   ├── reporting/
│   │   │   │   └── storage/
│   │   │   ├── common/
│   │   │   │   ├── guards/
│   │   │   │   ├── interceptors/
│   │   │   │   ├── filters/
│   │   │   │   └── decorators/
│   │   │   └── config/
│   │   ├── prisma/
│   │   │   └── schema.prisma
│   │   ├── test/
│   │   └── package.json
│   │
│   └── worker/                       # Execution worker (NestJS standalone)
│       ├── src/
│       │   ├── main.ts
│       │   ├── worker.module.ts
│       │   ├── processors/
│       │   │   └── execution.processor.ts
│       │   ├── docker/
│       │   │   ├── docker.service.ts
│       │   │   └── container-lifecycle.ts
│       │   ├── logs/
│       │   │   └── log-stream.service.ts
│       │   └── artifacts/
│       │       └── artifact-collector.ts
│       └── package.json
│
├── packages/
│   ├── shared/                       # Shared types, constants, Zod schemas
│   │   ├── src/
│   │   │   ├── dto/
│   │   │   ├── enums/
│   │   │   ├── schemas/              # AI output JSON schemas
│   │   │   └── utils/
│   │   └── package.json
│   │
│   ├── ai-prompts/                   # Versioned prompt templates
│   │   ├── test-case-generation/
│   │   ├── playwright-generation/
│   │   └── bug-report-generation/
│   │
│   └── eslint-config/                # Shared lint rules
│
├── infrastructure/
│   ├── docker/
│   │   ├── docker-compose.yml        # Dev stack
│   │   ├── docker-compose.prod.yml
│   │   ├── playwright-runner/
│   │   │   ├── Dockerfile
│   │   │   └── entrypoint.sh
│   │   └── ollama/
│   │       └── modelfile
│   │
│   ├── k8s/                          # Future Kubernetes manifests
│   │   ├── base/
│   │   └── overlays/
│   │
│   └── scripts/
│       ├── seed.sh
│       └── migrate.sh
│
├── docs/
│   ├── ARCHITECTURE.md               # This document
│   ├── API.md                        # OpenAPI export / examples
│   ├── ADR/                          # Architecture Decision Records
│   └── RUNBOOKS/
│
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── cd.yml
│
├── turbo.json
├── pnpm-workspace.yaml
├── package.json
└── README.md
```

---

## 7. Database Schema

### 7.1 Entity Relationship Overview

```
users ─────┬───── project_members ───── projects
           │
           ├───── ai_requests ─────┬───── test_cases
           │                     └───── generated_scripts
           │
           └───── execution_jobs ─────┬───── execution_logs
                                      └───── execution_reports
```

### 7.2 Prisma Schema (Conceptual)

```prisma
// ─── ENUMS ───────────────────────────────────────────────

enum UserRole {
  ADMIN
  QA_LEAD
  QA_ENGINEER
  VIEWER
}

enum AiRequestType {
  TEST_CASE_GENERATION
  PLAYWRIGHT_GENERATION
  BUG_REPORT_GENERATION
}

enum AiRequestStatus {
  PENDING
  PROCESSING
  COMPLETED
  FAILED
}

enum TestCaseType {
  POSITIVE
  NEGATIVE
  BOUNDARY
  EDGE
  SECURITY
  PERFORMANCE
}

enum Priority {
  CRITICAL
  HIGH
  MEDIUM
  LOW
}

enum Severity {
  BLOCKER
  CRITICAL
  MAJOR
  MINOR
  TRIVIAL
}

enum ExecutionJobStatus {
  QUEUED
  ASSIGNED
  PREPARING
  INSTALLING
  RUNNING
  COLLECTING
  COMPLETED
  FAILED
  CANCELLED
  TIMEOUT
}

enum LogLevel {
  DEBUG
  INFO
  WARN
  ERROR
}

enum ScriptLanguage {
  TYPESCRIPT
}

enum StorageBackend {
  LOCAL
  MINIO
  S3
}

// ─── MODELS ──────────────────────────────────────────────

model User {
  id            String    @id @default(uuid())
  email         String    @unique
  passwordHash  String    @map("password_hash")
  firstName     String    @map("first_name")
  lastName      String    @map("last_name")
  role          UserRole  @default(QA_ENGINEER)
  isActive      Boolean   @default(true) @map("is_active")
  createdAt     DateTime  @default(now()) @map("created_at")
  updatedAt     DateTime  @updatedAt @map("updated_at")

  refreshTokens RefreshToken[]
  projects      Project[]        @relation("ProjectOwner")
  memberships   ProjectMember[]
  aiRequests    AiRequest[]
  executionJobs ExecutionJob[]

  @@map("users")
}

model RefreshToken {
  id        String   @id @default(uuid())
  token     String   @unique
  userId    String   @map("user_id")
  expiresAt DateTime @map("expires_at")
  createdAt DateTime @default(now()) @map("created_at")
  revokedAt DateTime? @map("revoked_at")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("refresh_tokens")
}

model Project {
  id          String   @id @default(uuid())
  name        String
  description String?
  ownerId     String   @map("owner_id")
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  owner         User              @relation("ProjectOwner", fields: [ownerId], references: [id])
  members       ProjectMember[]
  aiRequests    AiRequest[]
  testCases     TestCase[]
  scripts       GeneratedScript[]
  executionJobs ExecutionJob[]

  @@index([ownerId])
  @@map("projects")
}

model ProjectMember {
  id        String   @id @default(uuid())
  projectId String   @map("project_id")
  userId    String   @map("user_id")
  role      UserRole @default(QA_ENGINEER)
  joinedAt  DateTime @default(now()) @map("joined_at")

  project Project @relation(fields: [projectId], references: [id], onDelete: Cascade)
  user    User    @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([projectId, userId])
  @@map("project_members")
}

model AiRequest {
  id              String          @id @default(uuid())
  projectId       String          @map("project_id")
  userId          String          @map("user_id")
  type            AiRequestType
  status          AiRequestStatus @default(PENDING)
  model           String          // e.g. "qwen2.5-coder"
  prompt          String          @db.Text
  rawResponse     String?         @map("raw_response") @db.Text
  parsedResponse  Json?           @map("parsed_response")
  inputPayload    Json            @map("input_payload")  // user story, AC, etc.
  tokenCount      Int?            @map("token_count")
  latencyMs       Int?            @map("latency_ms")
  errorMessage    String?         @map("error_message") @db.Text
  createdAt       DateTime        @default(now()) @map("created_at")
  completedAt     DateTime?       @map("completed_at")

  project  Project           @relation(fields: [projectId], references: [id])
  user     User              @relation(fields: [userId], references: [id])
  testCases      TestCase[]
  generatedScripts GeneratedScript[]

  @@index([projectId, type])
  @@index([userId])
  @@index([status])
  @@map("ai_requests")
}

model TestCase {
  id              String       @id @default(uuid())
  projectId       String       @map("project_id")
  aiRequestId     String?      @map("ai_request_id")
  externalId      String       @map("external_id")  // TC-001 format
  title           String
  type            TestCaseType
  precondition    String?      @db.Text
  steps           Json         // string[] or structured steps
  expectedResult  String       @map("expected_result") @db.Text
  priority        Priority     @default(MEDIUM)
  tags            String[]     @default([])
  isArchived      Boolean      @default(false) @map("is_archived")
  createdAt       DateTime     @default(now()) @map("created_at")
  updatedAt       DateTime     @updatedAt @map("updated_at")

  project   Project    @relation(fields: [projectId], references: [id])
  aiRequest AiRequest? @relation(fields: [aiRequestId], references: [id])

  @@unique([projectId, externalId])
  @@index([projectId, type])
  @@map("test_cases")
}

model GeneratedScript {
  id            String         @id @default(uuid())
  projectId     String         @map("project_id")
  aiRequestId   String?        @map("ai_request_id")
  name          String
  language      ScriptLanguage @default(TYPESCRIPT)
  framework     String         @default("playwright")
  pageObjects   Json?          @map("page_objects")   // { filename: content }
  testFiles     Json           @map("test_files")     // { filename: content }
  testData      Json?          @map("test_data")
  configSnippet String?        @map("config_snippet") @db.Text
  version       Int            @default(1)
  createdAt     DateTime       @default(now()) @map("created_at")

  project   Project    @relation(fields: [projectId], references: [id])
  aiRequest AiRequest? @relation(fields: [aiRequestId], references: [id])

  @@index([projectId])
  @@map("generated_scripts")
}

model ExecutionJob {
  id              String             @id @default(uuid())
  projectId       String             @map("project_id")
  userId          String             @map("user_id")
  status          ExecutionJobStatus @default(QUEUED)
  queueJobId      String?            @map("queue_job_id")
  workerId        String?            @map("worker_id")
  containerId     String?            @map("container_id")
  projectZipPath  String             @map("project_zip_path")
  branch          String?
  playwrightArgs  String?            @map("playwright_args")  // e.g. "--grep @smoke"
  nodeVersion     String             @default("20") @map("node_version")
  timeoutSeconds  Int                @default(3600) @map("timeout_seconds")
  startedAt       DateTime?          @map("started_at")
  completedAt     DateTime?          @map("completed_at")
  durationMs      Int?               @map("duration_ms")
  errorMessage    String?            @map("error_message") @db.Text
  createdAt       DateTime           @default(now()) @map("created_at")

  project  Project           @relation(fields: [projectId], references: [id])
  user     User              @relation(fields: [userId], references: [id])
  logs     ExecutionLog[]
  report   ExecutionReport?

  @@index([projectId, status])
  @@index([status, createdAt])
  @@map("execution_jobs")
}

model ExecutionLog {
  id            String   @id @default(uuid())
  jobId         String   @map("job_id")
  sequence      Int      // monotonic for ordering
  level         LogLevel @default(INFO)
  source        String   // "npm", "playwright", "worker", "docker"
  message       String   @db.Text
  timestamp     DateTime @default(now())

  job ExecutionJob @relation(fields: [jobId], references: [id], onDelete: Cascade)

  @@unique([jobId, sequence])
  @@index([jobId, sequence])
  @@map("execution_logs")
}

model ExecutionReport {
  id              String         @id @default(uuid())
  jobId           String         @unique @map("job_id")
  totalTests      Int            @default(0) @map("total_tests")
  passed          Int            @default(0)
  failed          Int            @default(0)
  skipped         Int            @default(0)
  flaky           Int            @default(0)
  durationMs      Int            @default(0) @map("duration_ms")
  htmlReportPath  String?        @map("html_report_path")
  jsonReportPath  String?        @map("json_report_path")
  storageBackend  StorageBackend @default(LOCAL) @map("storage_backend")
  artifacts       Json           @default("[]")  // [{ type, path, size }]
  summary         Json?          // parsed playwright JSON report
  createdAt       DateTime       @default(now()) @map("created_at")

  job ExecutionJob @relation(fields: [jobId], references: [id], onDelete: Cascade)

  @@map("execution_reports")
}
```

### 7.3 Indexing Strategy

- **Hot paths:** `execution_jobs(status, created_at)`, `execution_logs(job_id, sequence)`, `ai_requests(project_id, type)`
- **Partial indexes (future):** Active jobs only (`WHERE status NOT IN ('COMPLETED','FAILED')`)
- **Retention:** `execution_logs` partitioned by month; archive logs > 90 days to cold storage

---

## 8. API Design

**Base URL:** `https://api.qaforge.internal/v1`  
**Auth:** `Authorization: Bearer <access_token>`  
**Content-Type:** `application/json` (except file uploads: `multipart/form-data`)  
**Error Format:**

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "correlationId": "550e8400-e29b-41d4-a716-446655440000",
  "details": [{ "field": "email", "message": "Invalid email" }]
}
```

### 8.1 Authentication

#### POST `/auth/register`

**Request:**
```json
{
  "email": "qa@company.com",
  "password": "SecurePass123!",
  "firstName": "Jane",
  "lastName": "Doe"
}
```

**Response (201):**
```json
{
  "user": {
    "id": "uuid",
    "email": "qa@company.com",
    "firstName": "Jane",
    "lastName": "Doe",
    "role": "QA_ENGINEER"
  },
  "accessToken": "eyJ...",
  "refreshToken": "eyJ...",
  "expiresIn": 900
}
```

#### POST `/auth/login`

**Request:**
```json
{
  "email": "qa@company.com",
  "password": "SecurePass123!"
}
```

**Response (200):** Same shape as register.

#### POST `/auth/refresh`

**Request:**
```json
{ "refreshToken": "eyJ..." }
```

**Response (200):**
```json
{
  "accessToken": "eyJ...",
  "expiresIn": 900
}
```

---

### 8.2 Projects

#### POST `/projects`

**Request:**
```json
{
  "name": "Checkout Service QA",
  "description": "E-commerce checkout flow tests"
}
```

**Response (201):**
```json
{
  "id": "proj-uuid",
  "name": "Checkout Service QA",
  "description": "E-commerce checkout flow tests",
  "ownerId": "user-uuid",
  "createdAt": "2026-06-13T10:00:00Z"
}
```

#### GET `/projects`

**Response (200):**
```json
{
  "data": [{ "id": "...", "name": "...", "memberCount": 3 }],
  "meta": { "page": 1, "limit": 20, "total": 5 }
}
```

---

### 8.3 AI — Test Case Generation (Phase 1)

#### POST `/projects/:projectId/ai/test-cases`

**Request:**
```json
{
  "userStory": "As a customer, I want to add items to my cart so that I can purchase them later.",
  "acceptanceCriteria": [
    "User can add a product from the product detail page",
    "Cart badge updates with item count",
    "Duplicate items increment quantity"
  ],
  "businessRequirements": "Must support guest and authenticated users. Max 50 items per cart.",
  "model": "llama3",
  "includeTypes": ["POSITIVE", "NEGATIVE", "BOUNDARY", "EDGE", "SECURITY", "PERFORMANCE"]
}
```

**Response (202 Accepted — async processing):**
```json
{
  "aiRequestId": "ai-req-uuid",
  "status": "PROCESSING",
  "pollUrl": "/v1/ai/requests/ai-req-uuid"
}
```

**GET `/ai/requests/:aiRequestId` — Response (200):**
```json
{
  "id": "ai-req-uuid",
  "type": "TEST_CASE_GENERATION",
  "status": "COMPLETED",
  "model": "llama3",
  "latencyMs": 12400,
  "testCases": [
    {
      "externalId": "TC-001",
      "title": "Add single item to empty cart",
      "type": "POSITIVE",
      "precondition": "User is on product detail page with available stock",
      "steps": [
        "Click 'Add to Cart' button",
        "Observe cart badge"
      ],
      "expectedResult": "Item appears in cart; badge shows '1'",
      "priority": "HIGH"
    }
  ]
}
```

---

### 8.4 AI — Playwright Generation (Phase 1)

#### POST `/projects/:projectId/ai/playwright`

**Request:**
```json
{
  "testCaseIds": ["tc-uuid-1", "tc-uuid-2"],
  "baseUrl": "https://staging.example.com",
  "model": "qwen2.5-coder",
  "options": {
    "usePageObjectModel": true,
    "includeTestData": true,
    "browser": "chromium"
  }
}
```

**Response (202):**
```json
{
  "aiRequestId": "ai-req-uuid",
  "status": "PROCESSING"
}
```

**Completed response includes:**
```json
{
  "generatedScript": {
    "id": "script-uuid",
    "name": "Cart Flow Tests",
    "testFiles": {
      "tests/cart.spec.ts": "import { test, expect } from '@playwright/test';\n..."
    },
    "pageObjects": {
      "pages/CartPage.ts": "export class CartPage { ... }"
    },
    "testData": {
      "products": [{ "sku": "PROD-001", "name": "Widget" }]
    }
  }
}
```

---

### 8.5 AI — Bug Report Generation (Phase 1)

#### POST `/projects/:projectId/ai/bug-reports`

**Request:**
```json
{
  "issueDescription": "When adding 51 items to cart, the app shows success but cart shows 50 items silently.",
  "environment": {
    "browser": "Chrome 125",
    "os": "Windows 11",
    "url": "https://staging.example.com/cart"
  },
  "model": "llama3"
}
```

**Response (200):**
```json
{
  "aiRequestId": "ai-req-uuid",
  "bugReport": {
    "title": "Cart silently truncates at 50 items without user notification",
    "environment": "Chrome 125 / Windows 11 / staging.example.com",
    "stepsToReproduce": ["..."],
    "actualResult": "Cart displays 50 items; no error shown",
    "expectedResult": "User receives validation error when exceeding 50 item limit",
    "severity": "MAJOR",
    "priority": "HIGH"
  }
}
```

---

### 8.6 AI History

#### GET `/projects/:projectId/ai/history`

**Query:** `?type=TEST_CASE_GENERATION&page=1&limit=20`

**Response (200):**
```json
{
  "data": [
    {
      "id": "ai-req-uuid",
      "type": "TEST_CASE_GENERATION",
      "prompt": "...",
      "status": "COMPLETED",
      "model": "llama3",
      "createdAt": "2026-06-13T10:00:00Z",
      "testCaseCount": 12,
      "scriptCount": 0
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 45 }
}
```

---

### 8.7 Execution — Submit Job (Phase 2)

#### POST `/projects/:projectId/executions`

**Request:** `multipart/form-data`
- `file`: ZIP (max 100MB)
- `playwrightArgs` (optional): `"--grep @smoke"`
- `timeoutSeconds` (optional): `3600`

**Response (202):**
```json
{
  "jobId": "exec-uuid",
  "status": "QUEUED",
  "streamUrl": "/v1/executions/exec-uuid/logs/stream",
  "statusUrl": "/v1/executions/exec-uuid"
}
```

#### GET `/executions/:jobId`

**Response (200):**
```json
{
  "id": "exec-uuid",
  "status": "RUNNING",
  "startedAt": "2026-06-13T10:05:00Z",
  "durationMs": null,
  "workerId": "worker-01",
  "report": null
}
```

**Response when completed:**
```json
{
  "id": "exec-uuid",
  "status": "COMPLETED",
  "durationMs": 145000,
  "report": {
    "totalTests": 24,
    "passed": 22,
    "failed": 1,
    "skipped": 1,
    "htmlReportUrl": "/v1/executions/exec-uuid/artifacts/html-report",
    "artifacts": [
      { "type": "screenshot", "name": "test-failed-1.png", "url": "..." },
      { "type": "video", "name": "test-failed-1.webm", "url": "..." },
      { "type": "trace", "name": "trace.zip", "url": "..." }
    ]
  }
}
```

---

### 8.8 Real-time Log Streaming (Phase 2)

#### GET `/executions/:jobId/logs/stream`

**Headers:** `Accept: text/event-stream`

**SSE Events:**
```
event: log
data: {"sequence":1,"level":"INFO","source":"worker","message":"Job assigned to worker-01","timestamp":"..."}

event: log
data: {"sequence":2,"level":"INFO","source":"npm","message":"added 847 packages","timestamp":"..."}

event: status
data: {"status":"RUNNING"}

event: complete
data: {"status":"COMPLETED","reportId":"report-uuid"}
```

#### GET `/executions/:jobId/logs`

**Query:** `?fromSequence=0&limit=500` (historical pagination)

---

### 8.9 Execution History & Dashboard (Phase 2)

#### GET `/projects/:projectId/executions`

**Query:** `?status=COMPLETED&page=1&limit=20`

**Response (200):**
```json
{
  "data": [
    {
      "id": "exec-uuid",
      "status": "COMPLETED",
      "durationMs": 145000,
      "summary": { "passed": 22, "failed": 1, "skipped": 1 },
      "createdAt": "2026-06-13T10:00:00Z"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 128 }
}
```

#### GET `/projects/:projectId/dashboard`

**Response (200):**
```json
{
  "totalExecutions": 128,
  "passRate": 91.4,
  "avgDurationMs": 132000,
  "recentFailures": 3,
  "last7Days": [
    { "date": "2026-06-07", "passed": 45, "failed": 2 }
  ]
}
```

---

### 8.10 API Versioning & OpenAPI

- All routes prefixed with `/v1`
- NestJS `@nestjs/swagger` generates OpenAPI 3.1 spec at `/v1/docs`
- Breaking changes → `/v2`; maintain `/v1` for 6 months

---

## 9. Redis Queue Design

### 9.1 Queue Topology

```
Redis Instance
├── BullMQ Queue: qaforge:execution:jobs      (main execution queue)
├── BullMQ Queue: qaforge:execution:priority  (manual re-runs, QA lead)
├── BullMQ Queue: qaforge:ai:generation       (AI requests — optional async)
├── Pub/Sub Channel: qaforge:logs:{jobId}     (real-time log fan-out)
├── Pub/Sub Channel: qaforge:status:{jobId}   (status change events)
└── Keys: qaforge:ratelimit:{userId}          (sliding window rate limit)
```

### 9.2 Job Payload Schema

```typescript
interface ExecutionJobPayload {
  jobId: string;           // DB execution_jobs.id
  projectId: string;
  userId: string;
  projectZipPath: string;  // storage path
  playwrightArgs?: string;
  nodeVersion: string;
  timeoutSeconds: number;
  correlationId: string;
}
```

### 9.3 Queue Configuration

| Setting | Value | Reason |
|---------|-------|--------|
| Concurrency per worker | 2–4 | Balance Docker overhead vs throughput |
| Max attempts | 2 | Retry transient Docker failures |
| Backoff | Exponential 30s | Avoid thundering herd |
| Job timeout | configurable + 60s buffer | Kill runaway containers |
| Priority | 1–10 | QA lead re-runs get priority 8 |
| Stalled interval | 30s | Detect dead workers |

### 9.4 Worker Assignment Flow

1. API creates `execution_jobs` row (`QUEUED`)
2. API enqueues BullMQ job with `jobId`
3. Worker picks job → updates status `ASSIGNED` + `workerId`
4. Worker publishes status via Redis Pub/Sub
5. On completion/failure → final status + report persistence

### 9.5 Dead Letter Handling

- Failed jobs after max retries → `qaforge:execution:dlq`
- Admin endpoint to inspect/requeue DLQ jobs
- Alert on DLQ depth > threshold

---

## 10. Docker Architecture

### 10.1 Container Topology (Development)

```yaml
# docker-compose.yml services
services:
  postgres:     # PostgreSQL 16
  redis:        # Redis 7
  ollama:       # Ollama with mounted models
  api:          # NestJS API
  worker:       # Execution worker (mounts Docker socket)
  web:          # Next.js (dev mode)
```

### 10.2 Playwright Runner Image

**Image:** `qaforge/playwright-runner:1.0`

**Base:** `mcr.microsoft.com/playwright:v1.44.0-jammy`

**Contents:**
- Node.js 20 LTS
- Pre-installed Playwright browsers (chromium default; optional firefox/webkit)
- `entrypoint.sh` — standardized run script
- Non-root user `qaforge` (UID 1001)

**Dockerfile strategy:**
```dockerfile
FROM mcr.microsoft.com/playwright:v1.44.0-jammy
RUN useradd -m -u 1001 qaforge
WORKDIR /workspace
COPY entrypoint.sh /entrypoint.sh
USER qaforge
ENTRYPOINT ["/entrypoint.sh"]
```

### 10.3 Container Execution Lifecycle

```
1. Worker creates temp directory: /var/qaforge/runs/{jobId}/
2. Extract uploaded ZIP to temp dir
3. docker run --rm \
     --name qaforge-run-{jobId} \
     --network none \                    # No outbound network (configurable)
     --memory 4g --cpus 2 \              # Resource limits
     --read-only \                       # Root FS read-only
     --tmpfs /tmp:size=1g \              # Writable temp
     -v {extractedProject}:/workspace:ro \
     -v {artifactsOut}:/artifacts:rw \
     -e JOB_ID={jobId} \
     -e PLAYWRIGHT_ARGS="{args}" \
     qaforge/playwright-runner:1.0
4. entrypoint.sh:
   - npm ci (or npm install) → stream logs
   - npx playwright test → stream logs
   - Copy playwright-report/, test-results/ → /artifacts
5. Worker collects artifacts → storage
6. Container auto-removed (--rm)
```

### 10.4 Security Constraints

| Control | Implementation |
|---------|----------------|
| Network isolation | `--network none` default; allowlist mode for staging URL tests |
| Resource limits | `--memory`, `--cpus`, `--pids-limit 256` |
| Read-only root | `--read-only` + tmpfs mounts |
| No privileged mode | Never use `--privileged` |
| Socket mounting | Only worker host mounts `/var/run/docker.sock` |
| Image pinning | SHA256 digest in production |
| Secret injection | Env vars from worker; never bake into image |

### 10.5 Horizontal Scaling

- Multiple worker hosts each with Docker Engine
- BullMQ ensures at-most-one assignment per job
- Shared storage (NFS / MinIO) for ZIP input and artifact output
- Worker registers heartbeat in Redis: `qaforge:workers:{workerId}`

---

## 11. Worker Architecture

### 11.1 Worker Component Diagram

```
┌─────────────────────────────────────────────────────────┐
│                    Execution Worker                      │
│                                                          │
│  ┌──────────────┐   ┌──────────────┐   ┌─────────────┐ │
│  │ BullMQ       │   │ Job          │   │ Docker      │ │
│  │ Consumer     │──▶│ Orchestrator │──▶│ Service     │ │
│  └──────────────┘   └──────┬───────┘   └──────┬──────┘ │
│                            │                   │        │
│  ┌──────────────┐   ┌──────▼───────┐   ┌──────▼──────┐ │
│  │ Heartbeat    │   │ Log Stream   │   │ Artifact    │ │
│  │ Service      │   │ Publisher    │   │ Collector   │ │
│  └──────────────┘   └──────┬───────┘   └──────┬──────┘ │
│                            │                   │        │
│                     ┌──────▼───────┐   ┌──────▼──────┐ │
│                     │ Redis Pub/Sub│   │ Storage     │ │
│                     └──────────────┘   │ Provider    │ │
│                                        └─────────────┘ │
│  ┌──────────────┐   ┌──────────────┐                   │
│  │ Prisma Client│   │ Report       │                   │
│  │ (status/logs)│   │ Parser       │                   │
│  └──────────────┘   └──────────────┘                   │
└─────────────────────────────────────────────────────────┘
```

### 11.2 Worker State Machine

```
QUEUED → ASSIGNED → PREPARING → INSTALLING → RUNNING → COLLECTING → COMPLETED
                  ↘ FAILED (any stage)
                  ↘ CANCELLED (user cancel)
                  ↘ TIMEOUT (exceeded timeoutSeconds)
```

### 11.3 Log Streaming Pipeline

1. Docker stdout/stderr → Worker captures line-by-line
2. Assign monotonic `sequence` number
3. Batch insert to `execution_logs` (every 50 lines or 2s)
4. Publish to Redis `qaforge:logs:{jobId}`
5. API SSE endpoint subscribes and forwards to client

### 11.4 Artifact Collection

| Artifact | Source Path | Storage Path |
|----------|-------------|--------------|
| HTML Report | `playwright-report/` | `artifacts/{jobId}/html-report/` |
| JSON Results | `test-results/results.json` | `artifacts/{jobId}/results.json` |
| Screenshots | `test-results/**/*.png` | `artifacts/{jobId}/screenshots/` |
| Videos | `test-results/**/*.webm` | `artifacts/{jobId}/videos/` |
| Traces | `test-results/**/*.zip` | `artifacts/{jobId}/traces/` |

### 11.5 Worker Configuration

```env
WORKER_ID=worker-01
REDIS_URL=redis://redis:6379
DATABASE_URL=postgresql://...
STORAGE_PATH=/var/qaforge/storage
DOCKER_HOST=unix:///var/run/docker.sock
MAX_CONCURRENT_JOBS=3
PLAYWRIGHT_RUNNER_IMAGE=qaforge/playwright-runner:1.0
DEFAULT_TIMEOUT_SECONDS=3600
```

### 11.6 Graceful Shutdown

1. Receive SIGTERM → stop accepting new BullMQ jobs
2. Wait for in-flight jobs (max 30 min)
3. On timeout → mark jobs `FAILED` with reason "worker shutdown"
4. Remove heartbeat from Redis

---

## 12. Security Architecture

### 12.1 Authentication & Authorization

```
┌────────────┐     JWT Access Token (15 min)     ┌─────────────┐
│   Client   │────────────────────────────────────▶│  API Guard  │
└────────────┘                                     └──────┬──────┘
       │                                                  │
       │     Refresh Token (7 days, HTTP-only cookie       ▼
       │     or body)                              RBAC Check
       └────────────────────────────────────────▶ Role + Project Membership
```

**Roles & Permissions:**

| Permission | ADMIN | QA_LEAD | QA_ENGINEER | VIEWER |
|------------|-------|---------|-------------|--------|
| Manage users | ✓ | ✗ | ✗ | ✗ |
| Create project | ✓ | ✓ | ✓ | ✗ |
| AI generation | ✓ | ✓ | ✓ | ✗ |
| Submit execution | ✓ | ✓ | ✓ | ✗ |
| View reports | ✓ | ✓ | ✓ | ✓ |
| Cancel execution | ✓ | ✓ | Own jobs | ✗ |

### 12.2 Security Controls

| Domain | Control |
|--------|---------|
| **Transport** | TLS 1.3 everywhere; HSTS |
| **Passwords** | bcrypt (cost 12); min 12 chars policy |
| **JWT** | RS256 signing; short-lived access tokens |
| **Uploads** | ZIP bomb protection (max uncompressed ratio); virus scan hook (future) |
| **AI Prompts** | Input sanitization; max token limits; no PII in logs |
| **Execution** | Sandboxed Docker; no host FS access except designated paths |
| **Secrets** | Environment variables via Docker secrets / Vault (future) |
| **Audit** | All AI requests and executions logged with userId |
| **CORS** | Allowlist frontend origin only |
| **Rate Limiting** | 100 req/min general; 10 AI req/min per user |

### 12.3 Data Classification

- **Internal:** Test scripts, execution logs
- **Confidential:** User credentials, refresh tokens
- **Restricted:** Uploaded project ZIPs (may contain env files — scan and strip `.env`)

---

## 13. Deployment Architecture

### 13.1 Environment Tiers

| Environment | Purpose | Infrastructure |
|-------------|---------|----------------|
| **Local** | Developer machines | docker-compose |
| **Dev** | Integration testing | Single VM / Docker Compose |
| **Staging** | Pre-production | Docker Compose or K8s (1 node) |
| **Production** | Live platform | Kubernetes (future) → start with Docker Swarm or Compose on 3 VMs |

### 13.2 Production Topology (Target)

```
                    ┌─────────────┐
                    │   Nginx     │
                    │  (Reverse   │
                    │   Proxy)    │
                    └──────┬──────┘
                           │
              ┌────────────┼────────────┐
              ▼            ▼            ▼
        ┌──────────┐ ┌──────────┐ ┌──────────┐
        │ Web (x2) │ │ API (x3) │ │ SSE (x2) │
        └──────────┘ └────┬─────┘ └────┬─────┘
                          │            │
              ┌───────────┼────────────┘
              ▼           ▼
        ┌──────────┐ ┌──────────┐ ┌──────────────┐
        │ Postgres │ │  Redis   │ │ Ollama (GPU) │
        │ Primary  │ │ Cluster  │ │   Node       │
        └──────────┘ └──────────┘ └──────────────┘
              │
        ┌──────────┐
        │ Worker   │ × N (auto-scale on queue depth)
        │ Hosts    │
        └──────────┘
              │
        ┌──────────┐
        │ Storage  │ Local → MinIO cluster
        └──────────┘
```

### 13.3 CI/CD Pipeline

```
Push → Lint + Type Check → Unit Tests → Build Docker Images
  → Integration Tests (docker-compose)
  → Push to Registry
  → Deploy to Staging (auto)
  → Manual approval → Deploy to Production
```

### 13.4 Observability Stack (Recommended)

| Concern | Tool |
|---------|------|
| Logs | Structured JSON → Loki or ELK |
| Metrics | Prometheus + Grafana |
| Traces | OpenTelemetry → Jaeger |
| Alerts | Alertmanager → Slack/PagerDuty |
| Health | `/health`, `/ready` endpoints |

---

## 14. Sequence Diagrams

### 14.1 AI Test Case Generation

```mermaid
sequenceDiagram
    actor User
    participant Web as Next.js Web
    participant API as NestJS API
    participant DB as PostgreSQL
    participant Ollama as Ollama Server

    User->>Web: Paste user story + AC
    Web->>API: POST /projects/{id}/ai/test-cases
    API->>DB: Create ai_requests (PENDING)
    API->>DB: Update status PROCESSING
    API->>Ollama: POST /api/generate (prompt + model)
    Ollama-->>API: Stream/complete response
    API->>API: Parse & validate JSON (Zod)
    API->>DB: Insert test_cases
    API->>DB: Update ai_requests (COMPLETED)
    API-->>Web: 202 + aiRequestId
    Web->>API: GET /ai/requests/{id} (poll)
    API-->>Web: Test cases array
    Web-->>User: Display test cases
```

### 14.2 Playwright Execution

```mermaid
sequenceDiagram
    actor User
    participant Web as Next.js Web
    participant API as NestJS API
    participant Redis as Redis/BullMQ
    participant Worker as Execution Worker
    participant Docker as Playwright Container
    participant Storage as Artifact Storage
    participant DB as PostgreSQL

    User->>Web: Upload Playwright ZIP
    Web->>API: POST /projects/{id}/executions (multipart)
    API->>Storage: Store ZIP
    API->>DB: Create execution_jobs (QUEUED)
    API->>Redis: Enqueue job payload
    API-->>Web: 202 + jobId + streamUrl

    Worker->>Redis: Consume job
    Worker->>DB: Update status ASSIGNED
    Worker->>Storage: Extract ZIP to temp
    Worker->>Docker: docker run playwright-runner
    Docker->>Docker: npm ci
    Worker->>Redis: Publish logs (Pub/Sub)
    Docker->>Docker: npx playwright test
    Worker->>Redis: Publish logs
    Docker-->>Worker: Exit code + artifacts
    Worker->>Storage: Upload artifacts
    Worker->>DB: Insert execution_logs (batch)
    Worker->>DB: Insert execution_report
    Worker->>DB: Update status COMPLETED

    Web->>API: GET /executions/{id}/logs/stream (SSE)
    API->>Redis: Subscribe logs channel
    Redis-->>API: Log events
    API-->>Web: SSE log stream
    Web-->>User: Live logs + final report
```

### 14.3 Report Collection

```mermaid
sequenceDiagram
    participant Worker as Execution Worker
    participant Docker as Playwright Container
    participant FS as Temp Artifact Dir
    participant Storage as Storage Provider
    participant DB as PostgreSQL
    participant API as NestJS API
    participant Web as Next.js Web

    Docker->>FS: Write playwright-report/
    Docker->>FS: Write test-results/ (screenshots, videos, traces)
    Docker-->>Worker: Container exit code
    Worker->>FS: Read results.json
    Worker->>Worker: Parse Playwright JSON report
    Worker->>Storage: Upload html-report/
    Worker->>Storage: Upload screenshots/, videos/, traces/
    Worker->>DB: Create execution_report (counts, paths, summary JSON)
    Worker->>DB: Update execution_jobs (COMPLETED, durationMs)

    Web->>API: GET /executions/{jobId}
    API->>DB: Fetch job + report
    API-->>Web: Report summary + artifact URLs

    Web->>API: GET /executions/{jobId}/artifacts/html-report
    API->>Storage: Stream HTML report
    Storage-->>API: File stream
    API-->>Web: HTML content
```

---

## 15. Non-Functional Requirements

| NFR | Target | Implementation |
|-----|--------|----------------|
| **Availability** | 99.5% (Phase 2) | Multi-instance API; Redis sentinel |
| **API Latency** | p95 < 200ms (non-AI) | Connection pooling; indexed queries |
| **AI Generation** | p95 < 60s | Async processing; model warm-up |
| **Execution Throughput** | 10 concurrent jobs/worker host | Docker concurrency tuning |
| **Log Latency** | < 2s end-to-end | Redis Pub/Sub + SSE |
| **Storage** | 500GB initial | Retention policy; artifact TTL 30 days |
| **Concurrent Users** | 50 (Phase 1), 200 (Phase 2) | Horizontal API scaling |
| **Backup** | Daily PG dump | pg_dump cron + artifact sync |
| **Disaster Recovery** | RPO 24h, RTO 4h | Documented restore runbook |

---

## 16. Development Roadmap

### Phase 0 — Foundation (Weeks 1–2)

- Monorepo scaffolding (Turborepo, pnpm)
- Docker Compose dev environment
- PostgreSQL + Prisma schema v1
- NestJS API skeleton with health checks
- Next.js app with auth layout
- JWT authentication (register/login/refresh)
- CI pipeline (lint, typecheck, test)

### Phase 1 — KaneAI Clone (Weeks 3–8)

| Week | Deliverable |
|------|-------------|
| 3 | Project CRUD, RBAC guards |
| 4 | Ollama integration, prompt templates, model router |
| 5 | Test case generation API + UI |
| 6 | Playwright script generation API + UI |
| 7 | Bug report generation + AI history views |
| 8 | Phase 1 hardening, E2E tests, documentation |

### Phase 2 — HyperExecute Clone (Weeks 9–16)

| Week | Deliverable |
|------|-------------|
| 9 | ZIP upload, storage provider, validation |
| 10 | BullMQ queue, worker app skeleton |
| 11 | Docker executor, Playwright runner image |
| 12 | Log streaming (Redis Pub/Sub + SSE) |
| 13 | Artifact collection + report parsing |
| 14 | Execution dashboard + history UI |
| 15 | Horizontal worker scaling, resource limits |
| 16 | Phase 2 hardening, load testing, runbooks |

### Phase 3 — Enterprise Hardening (Weeks 17–24)

- MinIO storage adapter
- Kubernetes manifests
- OpenTelemetry integration
- Advanced RBAC + audit logs
- Webhook notifications (Slack, Teams)
- CI plugin (GitHub Actions integration)

### Phase 4 — Platform Evolution (Months 7–12)

- Multi-browser matrix execution
- Parallel shard execution
- Self-hosted grid foundation
- Billing/metering hooks
- Public API + API keys
- SaaS multi-tenancy preparation

---

## 17. Sprint Plan

**Sprint Duration:** 2 weeks  
**Team Assumption:** 2 backend, 2 frontend, 1 DevOps, 1 QA

### Sprint 1 (Foundation)
- **Goal:** Runnable monorepo with auth
- **Backend:** NestJS modules, Prisma, JWT auth, user CRUD
- **Frontend:** Login/register, protected layout, project list stub
- **DevOps:** docker-compose, CI workflow
- **DoD:** User can register, login, see empty dashboard

### Sprint 2 (Projects + Ollama)
- **Goal:** Project management + Ollama connectivity
- **Backend:** Project CRUD, membership, Ollama health check
- **Frontend:** Project create/list/detail pages
- **DevOps:** Ollama container with model pull scripts
- **DoD:** Create project; verify Ollama responds

### Sprint 3 (Test Case AI)
- **Goal:** End-to-end test case generation
- **Backend:** Prompt builder, test case parser, ai_requests persistence
- **Frontend:** User story form, generation progress, results table
- **QA:** Validate output quality against 5 sample stories
- **DoD:** Generate 10+ test cases from user story

### Sprint 4 (Playwright AI)
- **Goal:** Playwright TypeScript + POM generation
- **Backend:** Script generation use case, file bundle response
- **Frontend:** Test case selection, code preview, download ZIP
- **DoD:** Download runnable Playwright project from AI

### Sprint 5 (Bug Reports + History)
- **Goal:** Complete Phase 1 feature set
- **Backend:** Bug report generation, history API
- **Frontend:** Bug report form, AI history timeline
- **DoD:** Phase 1 feature complete; demo-ready

### Sprint 6 (Upload + Queue)
- **Goal:** Execution job submission pipeline
- **Backend:** ZIP upload, validation, BullMQ enqueue
- **Frontend:** Upload UI, job status page (polling)
- **DevOps:** Redis, worker container skeleton
- **DoD:** Job created and queued; visible in UI

### Sprint 7 (Docker Execution)
- **Goal:** First successful Playwright run in Docker
- **Backend:** Worker processor, Docker service
- **DevOps:** Playwright runner Dockerfile
- **DoD:** Sample Playwright ZIP executes; pass/fail captured

### Sprint 8 (Logs + Reports)
- **Goal:** Real-time logs and artifact collection
- **Backend:** SSE endpoint, report parser, artifact URLs
- **Frontend:** Live log viewer, report dashboard
- **DoD:** Watch npm install + test logs live; view HTML report

### Sprint 9 (Dashboard + Scale)
- **Goal:** Production-ready Phase 2
- **Backend:** Dashboard aggregations, cancel job, retry
- **DevOps:** Multi-worker setup, resource limits
- **QA:** Load test 20 concurrent executions
- **DoD:** Phase 2 complete; horizontal worker demo

---

## 18. Milestone Plan

| Milestone | Date (Relative) | Success Criteria | Exit Demo |
|-----------|-----------------|------------------|-----------|
| **M0: Dev Environment** | Week 2 | docker-compose up works; CI green | Dev onboarding doc |
| **M1: Auth & Projects** | Week 4 | JWT auth; project CRUD | Login → create project |
| **M2: AI Test Cases** | Week 6 | Generate test cases from story | Story → 15 test cases |
| **M3: Phase 1 Complete** | Week 8 | All KaneAI features + history | Full AI workflow demo |
| **M4: Job Pipeline** | Week 10 | Upload → queue → worker pickup | Job status transitions |
| **M5: First Execution** | Week 12 | Playwright runs in Docker | Green/red test result |
| **M6: Phase 2 Complete** | Week 16 | Logs + reports + dashboard | End-to-end execution demo |
| **M7: Production Ready** | Week 24 | Observability, backups, runbooks | Stakeholder sign-off |
| **M8: Platform Beta** | Month 12 | CI integration, multi-worker | Internal team adoption |

---

## 19. Risks & Mitigations

| Risk | Impact | Probability | Mitigation |
|------|--------|-------------|------------|
| Ollama model quality inconsistent | High | Medium | Structured output prompts; Zod validation; retry with fallback model |
| Docker escape / malicious ZIP | Critical | Low | Network none; read-only FS; resource limits; ZIP validation |
| Log volume overwhelms DB | Medium | Medium | Batch inserts; Pub/Sub primary path; log retention policy |
| Worker single point of failure | High | Medium | Multiple workers; heartbeat; job reassignment on stall |
| Storage growth unbounded | Medium | High | 30-day artifact TTL; compression; MinIO lifecycle rules |
| AI generation latency | Medium | High | Async 202 pattern; progress UI; queue-based AI jobs |
| Playwright version mismatch | Medium | Medium | Pin runner image version; validate package.json engines |

---

## 20. Future Evolution

QAForge Phase 1–2 establishes the core loop:

```
Requirements → AI Test Design → Automation Code → Isolated Execution → Reports
```

**Path to TestMuAI / LambdaTest competitor:**

1. **Multi-tenancy** — Organization/workspace isolation, billing meters
2. **Browser grid** — Playwright sharding across worker fleet
3. **Device lab** — Mobile emulators (Appium integration)
4. **Smart test selection** — AI-driven impact analysis
5. **Self-healing tests** — AI locators on failure
6. **Public cloud** — Regional worker pools, CDN for artifacts
7. **Marketplace** — Shared prompt templates, test libraries

The modular monolith → microservices extraction path ensures each capability can scale independently without architectural debt.

---

## Appendix A — Prompt Template Structure (Reference)

```
packages/ai-prompts/test-case-generation/v1/
├── system.md           # Role: senior QA architect
├── user.template.md    # {{userStory}}, {{acceptanceCriteria}}, {{businessRequirements}}
└── output.schema.json  # Zod-compatible JSON schema
```

## Appendix B — Health Check Endpoints

| Endpoint | Service | Checks |
|----------|---------|--------|
| `GET /health` | API | Process alive |
| `GET /ready` | API | PostgreSQL, Redis, Ollama reachable |
| `GET /worker/health` | Worker | Docker daemon, Redis, DB |

## Appendix C — Glossary

| Term | Definition |
|------|------------|
| **AI Request** | Single prompt/response cycle persisted for audit |
| **Execution Job** | One Playwright project run in an isolated container |
| **Worker** | Process that consumes BullMQ jobs and manages Docker |
| **Artifact** | Any output file: report, screenshot, video, trace |

---

*End of Architecture Document v1.0*
