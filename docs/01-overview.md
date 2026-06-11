# AI Factory Dashboard — Project Overview

## What Is It?

The **AI Factory Orchestration Dashboard** is a full-stack web platform that standardizes and automates how an enterprise takes an AI project from initial idea to production. It enforces a structured, governed 14-step journey split into two phases:

- **Phase 1 (Steps 1–5):** Human review gates — structured approval forms that capture intent, value, risk, and data readiness
- **Phase 2 (Steps 6–14):** Automated pipeline — provisions cloud infrastructure, creates repositories, wires CI/CD, and sets up monitoring

Every AI project in an organization flows through this same process, ensuring consistent governance, auditability, and value tracking.

---

## The Problem It Solves

Most enterprises run AI projects ad-hoc:
- Teams use different cloud tools and patterns for each project
- Risk and compliance reviews are bypassed or inconsistent
- There's no central record of what AI systems are running, who owns them, and what risk tier they are
- ROI tracking is done in spreadsheets, if at all

This platform makes **the right path the easy path** — the approval workflow guides stakeholders through structured reviews, and the automated pipeline ensures every AI project gets the same production-ready infrastructure.

---

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        Browser (React / Next.js)                        │
│                                                                         │
│   Dashboard  →  New Project  →  Approval Steps  →  Pipeline  →  Monitor │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │  HTTPS
┌────────────────────────────────▼────────────────────────────────────────┐
│                     Next.js 14 App Router (Node.js)                     │
│                                                                         │
│   • Edge Middleware (auth guard via NextAuth.js JWT)                    │
│   • Server Components (SSR for layout, project header, overview)        │
│   • Client Components (form pages, live pipeline view, metrics grid)    │
│   • API Routes: /api/projects  /api/pipeline  /api/monitoring           │
│                 /api/governance  /api/auth                               │
└───────────────┬────────────────────┬───────────────────────────────────┘
                │ Prisma ORM         │ BullMQ enqueue
┌───────────────▼──────┐  ┌──────────▼──────────────────────────────────┐
│  SQLite / PostgreSQL  │  │  Redis Queue  ←→  BullMQ Worker Process     │
│  (single source of    │  │                                              │
│   truth for all       │  │  • Picks up pipeline jobs                   │
│   state & outputs)    │  │  • Runs steps 6–14 sequentially             │
└──────────────────────┘  │  • Calls Cloud Adapter for each step         │
                           └──────────────┬───────────────────────────────┘
                                          │
           ┌──────────────────────────────▼──────────────────────────────┐
           │                   Cloud Adapter Layer                        │
           │                                                              │
           │   AWSAdapter      AzureAdapter      GCPAdapter              │
           │   ┌───────────┐   ┌───────────┐    ┌───────────┐           │
           │   │ Terraform  │   │ Terraform  │    │ Terraform  │          │
           │   │ SageMaker  │   │ Azure ML   │    │ Vertex AI  │          │
           │   │ S3 + ECR   │   │ Blob + ACR │    │ GCS + GAR  │          │
           │   │ CodePipeline│  │ Azure DevOps│   │ Cloud Build│          │
           │   │ CloudWatch │   │ Azure Monitor│  │ Cloud Ops  │          │
           │   └───────────┘   └───────────┘    └───────────┘           │
           └─────────────────────────────────────────────────────────────┘
                                          │
           ┌──────────────────────────────▼──────────────────────────────┐
           │               External Services (called by adapters)         │
           │                                                              │
           │   GitHub API   •   Grafana Cloud API   •   Datadog API       │
           │   Slack Webhook  •  Resend Email  •  Terraform CLI            │
           └─────────────────────────────────────────────────────────────┘
```

---

## Application Screenshots

### Sign In
![Sign In](./screenshots/01-signin.png)
*The sign-in page. In development, prefix email with `admin@`, `approver@`, or `submitter@` to set role.*

---

### Dashboard — Empty State
![Dashboard Empty](./screenshots/02-dashboard-empty.png)
*The main dashboard on first load. Shows 4 KPI tiles and a project grid with filter chips.*

---

### Dashboard — With Projects
![Dashboard with Projects](./screenshots/02-dashboard.png)
*Dashboard showing project cards. Each card shows domain, priority, business owner, approval progress bar, cloud stack, and relative creation time.*

---

### New Project Form
![New Project](./screenshots/03-new-project.png)
*The intake form. Captures project identity (name, domain, priority, owners), problem statement, expected outcome, and cloud infrastructure selection (AWS / Azure / GCP).*

---

### Project Overview
![Project Overview](./screenshots/04-project-overview.png)
*The project detail view. Shows the 5-step approval stepper at the top, full tab navigation, project metadata grid, problem statement, and quick-links to all tabs.*

---

## Core Workflow Summary

| Phase | Steps | Who | What |
|-------|-------|-----|------|
| Human Approval | 1–5 | Business + Technical stakeholders | Fill structured forms, submit for review, approver approves/rejects |
| Auto Pipeline | 6–14 | System (BullMQ worker) | Provisions infra, creates repos, wires CI/CD, monitoring |
| Governance Gate | Step 11 | Compliance reviewer | Human must approve before pipeline continues |

---

## Technology Stack at a Glance

| Concern | Technology |
|---------|-----------|
| Frontend | Next.js 14 App Router + TypeScript + Tailwind CSS + shadcn/ui |
| State | Zustand (client) + Next.js Server Components (server) |
| Auth | NextAuth.js v5 — JWT sessions, RBAC (Viewer/Submitter/Approver/Admin) |
| Database | SQLite (dev) / PostgreSQL (prod) via Prisma ORM |
| Job Queue | BullMQ + Redis — durable, retriable pipeline execution |
| Cloud IaC | Terraform — called as child process, dry-run flag for dev |
| Monitoring | Grafana Cloud API + Datadog API (both configurable) |
| Notifications | Slack webhooks + email via Resend |
| Containerization | Docker + docker-compose (app + worker + Redis + Postgres) |

---

## Local Setup

```bash
# Prerequisites: Node 20+, Docker Desktop

cd ai-factory-dashboard
cp .env.example .env.local   # fill cloud credentials

docker-compose up -d         # PostgreSQL + Redis

npx prisma db push
npx prisma generate

npm run dev                  # Next.js on :3000

# In a second terminal:
npx tsx src/worker/index.ts  # BullMQ pipeline worker
```

For local development without real cloud credentials:
```bash
MOCK_ADAPTERS=true
TERRAFORM_DRY_RUN=true
```
