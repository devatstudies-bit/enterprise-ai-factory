# AI Factory Dashboard — Documentation

This folder contains in-depth documentation for the AI Factory Orchestration Dashboard.

---

## Documents

| File | Description |
|------|-------------|
| [01-overview.md](./01-overview.md) | What the app is, the problem it solves, high-level architecture diagram with all UI screenshots, tech stack summary, and local setup commands |
| [02-architecture-deep-dive.md](./02-architecture-deep-dive.md) | Request lifecycle, full route map, Server vs Client component strategy, auth architecture (Edge + Node.js), pipeline execution design, cloud adapter pattern, state management, DB transaction patterns, AI pattern detection, error handling |
| [03-workflow-guide.md](./03-workflow-guide.md) | Every step in the 14-step journey with screenshots: all 5 approval form fields documented, automated pipeline step details, eval harness thresholds table, governance gate resume flow, monitoring |
| [04-data-model.md](./04-data-model.md) | Entity relationship diagram, all Prisma models with field-level docs, status transition flows, example JSON blobs for `formData` and pipeline step `output`, key indexes |
| [05-api-reference.md](./05-api-reference.md) | All API routes with request/response shapes, auth requirements per endpoint, Zod validation errors, HTTP status code table |
| [06-infrastructure-and-deployment.md](./06-infrastructure-and-deployment.md) | Environment variables reference, docker-compose setup, production standalone build, cloud adapter details (Terraform resources per provider), multi-cloud parallel execution, database migrations, security considerations |
| [07-governance-and-monitoring.md](./07-governance-and-monitoring.md) | Governance checklist bootstrap, step 11 halt/resume mechanics, AI Registry ID generation, risk tiers and their downstream impact, notification configuration (Slack + Resend), monitoring architecture (Grafana/Datadog templates), live metrics, value realization tracking |

---

## Screenshots

All screenshots are in [screenshots/](./screenshots/):

| File | Page |
|------|------|
| `01-signin.png` | Sign-in page |
| `02-dashboard-empty.png` | Dashboard — empty state |
| `02-dashboard.png` | Dashboard — with projects |
| `03-new-project.png` | New project form |
| `04-project-overview.png` | Project detail overview |
| `05-intake.png` | Step 1 — Intake form |
| `06-value.png` | Step 2 — Value Hypothesis form |
| `07-feasibility.png` | Step 3 — Feasibility form |
| `08-risk.png` | Step 4 — Risk Classification form |
| `09-data-readiness.png` | Step 5 — Data Readiness form |
| `10-pipeline.png` | Pipeline execution view |
| `11-monitoring.png` | Monitoring tab — live metrics |
| `12-governance.png` | Governance tab — checklist |

---

## Quick Reference

**Start the app locally:**
```bash
docker-compose up -d db redis
npx prisma db push && npx prisma generate
npm run dev                   # :3000
npx tsx src/worker/index.ts   # pipeline worker
```

**Dev credentials (role by email prefix):**
- `admin@example.com` → ADMIN (all permissions)
- `approver@example.com` → APPROVER (approve steps, trigger pipeline)
- `submitter@example.com` → SUBMITTER (create projects, fill forms)
- `viewer@example.com` → VIEWER (read-only)

**Disable real cloud calls:**
```bash
MOCK_ADAPTERS=true
TERRAFORM_DRY_RUN=true
```
