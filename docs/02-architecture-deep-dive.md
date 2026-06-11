# Architecture Deep Dive

## 1. Request Lifecycle

Every browser request flows through four layers before reaching application code:

```
Browser
  │
  ▼  (TLS + HTTP/2)
Next.js Router Server
  │
  ▼  src/proxy.ts  (Edge Middleware — runs in Vercel Edge / Node.js Edge Runtime)
  │  • Reads JWT from authjs.session-token cookie
  │  • If no valid session → redirect /auth/signin
  │  • If valid → forwards to renderer
  │
  ▼  (app)/layout.tsx  (Server Component)
  │  • Calls auth() — verifies session again, gets role
  │  • Renders Sidebar + TopBar shell
  │
  ▼  (app)/projects/[id]/layout.tsx  (Server Component, project pages only)
  │  • Calls getProjectById(id) — Prisma query
  │  • If null → notFound() (Next.js 404)
  │  • Renders 5-step stepper + tab nav
  │
  ▼  Page Component  (Server or Client depending on page)
     • Server component: renders with SSR data, returns HTML
     • Client component: renders shell, then fetches via API in browser
```

---

## 2. Route Map

```
/                                    (app)/page.tsx              SERVER
/projects/new                        (app)/projects/new/page.tsx CLIENT
/projects/[id]                       (app)/projects/[id]/page.tsx SERVER
/projects/[id]/intake                (app)/projects/[id]/intake/  CLIENT
/projects/[id]/value                 (app)/projects/[id]/value/   CLIENT
/projects/[id]/feasibility           (app)/projects/[id]/feasibility/ CLIENT
/projects/[id]/risk                  (app)/projects/[id]/risk/    CLIENT
/projects/[id]/data                  (app)/projects/[id]/data/    CLIENT
/projects/[id]/pipeline              (app)/projects/[id]/pipeline/ SERVER
/projects/[id]/monitoring            (app)/projects/[id]/monitoring/ CLIENT
/projects/[id]/governance            (app)/projects/[id]/governance/ CLIENT
/auth/signin                         auth/signin/page.tsx         SERVER (Server Action)

/api/projects                        GET list, POST create
/api/projects/[id]                   GET, PATCH, DELETE
/api/projects/[id]/approve           POST approve a step
/api/projects/[id]/trigger           POST trigger pipeline
/api/projects/[id]/steps/[step]      GET/PATCH step form data
/api/pipeline/[id]/status            GET pipeline run status
/api/pipeline/[id]/approve-gate      POST approve step 11
/api/monitoring/[id]                 GET live metrics
/api/governance/[id]                 GET/PATCH governance items
/api/auth/[...nextauth]              NextAuth.js handler
```

---

## 3. Server vs Client Component Strategy

### Server Components (SSR)
Used where the page needs **initial data** before JavaScript loads:

- **Dashboard (`/`)** — `listProjects()` runs on server; no client-side loading state
- **Project overview (`/projects/[id]`)** — full project detail rendered as HTML
- **Pipeline page (`/projects/[id]/pipeline`)** — initial pipeline run state from Prisma

**Benefit:** First contentful paint is a complete, readable page. No skeleton loaders.

### Client Components
Used for **interactive forms and live-updating views**:

- **All approval step pages (intake → data)** — React state manages form fields, debounced saves, role-based approve button
- **`PipelineView`** — polls `/api/pipeline/[id]/status` every 1.5 seconds while running
- **`MetricsGrid`** — polls `/api/monitoring/[id]` every 30 seconds
- **`CloudSelector`** — toggle buttons for AWS / Azure / GCP multi-select

---

## 4. Authentication Architecture

```
┌─────────────────────────────────────────────────────────┐
│  src/lib/auth.config.ts  (Edge-safe, no Prisma)          │
│  • JWT strategy                                          │
│  • authorized() callback → protects all non-auth routes  │
│  • jwt() callback → embeds user.id and user.role in token│
│  • session() callback → surfaces id + role to components │
└─────────────────────────────────────────────────────────┘
            ↑ imported by
┌───────────────────┐         ┌────────────────────────────┐
│  src/proxy.ts     │         │  src/lib/auth.ts           │
│  (Edge Middleware)│         │  (Node.js — Prisma adapter)│
│  • Reads JWT only │         │  • Credentials provider    │
│  • No DB access   │         │  • Upserts User on sign-in │
└───────────────────┘         │  • Role assigned by email  │
                              │    prefix (dev mode)        │
                              └────────────────────────────┘
```

**Role enforcement at API layer:**

```typescript
// src/app/api/projects/[id]/approve/route.ts
const session = await auth()
if (!session || !['APPROVER', 'ADMIN'].includes(session.user.role)) {
  return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
}
```

Roles:
| Role | Can do |
|------|--------|
| VIEWER | Read projects, steps, pipeline status |
| SUBMITTER | Create projects, fill step forms |
| APPROVER | Approve/reject steps, trigger pipeline, approve governance gate |
| ADMIN | Everything, including user management |

---

## 5. Pipeline Execution Architecture

The most architecturally interesting part of the system.

### Why Not In-Process Async?

```
❌ Inline async in API route:
   POST /api/projects/[id]/trigger
     → await runAllSteps()   ← times out after 10–30s
     
✓  Enqueue + separate worker:
   POST /api/projects/[id]/trigger
     → create PipelineRun in DB (status=QUEUED)
     → enqueuePipelineRun(payload) → Redis job
     → return { runId }
```

Serverless functions have timeouts. A pipeline that runs Terraform, creates GitHub repos, and wires Grafana can take 3–10 minutes. BullMQ + Redis provides:
- **Durability** — job survives a server restart
- **Retries** — 3 attempts with exponential backoff (5s, 25s, 125s)
- **Rate limiting** — 10 jobs/sec to avoid hammering cloud APIs
- **Concurrency** — up to 5 concurrent pipeline runs

### Step Execution Loop (Worker)

```typescript
// src/worker/index.ts — simplified
for (const stepDef of PIPELINE_STEPS) {
  const stepRun = run.steps.find(s => s.stepNumber === stepDef.number)
  
  if (stepRun.status === 'DONE' || stepRun.status === 'SKIPPED') continue
  if (stepRun.status === 'NEEDS_REVIEW') break  // paused at step 11

  await markRunning(stepDef.number)

  switch (stepDef.number) {
    case 6:  output = await runPatternSelection(projectId); break
    case 7:  output = await runInfraProvisioning(cloudStack, config); break
    case 8:  output = await runBuildBuyCheck(projectName); break
    case 9:  output = await runDevEnvironment(cloudStack, config); break
    case 10: output = await runEvalHarness(projectId, riskTier); break
    case 11: await pauseForGovernanceGate(); return  // worker exits
    case 12: output = await runCICD(cloudStack, config); break
    case 13: output = await runAdoptionKit(projectId, projectName); break
    case 14: output = await runMonitoring(cloudStack, config, stack); break
  }

  await markDone(stepDef.number, output)
}

await markPipelineCompleted()
```

### Governance Gate Resume Flow

```
Worker hits step 11
  → status = NEEDS_REVIEW, pipeline = PAUSED
  → sends Slack + email notification
  → worker job ENDS (returns)
  
Human clicks "Approve & Continue" in dashboard
  → POST /api/pipeline/[runId]/approve-gate
  → step 11 marked DONE
  → new BullMQ job enqueued with same runId
  
Worker picks up new job
  → finds steps 6–11 already DONE
  → skips them (continues from step 12)
  → resumes CI/CD → Adoption Kit → Monitoring
```

---

## 6. Cloud Adapter Pattern

### Interface

```typescript
interface CloudAdapter {
  provisionInfrastructure(config: CloudAdapterConfig): Promise<AdapterResult>
  createRepository(config: CloudAdapterConfig):        Promise<AdapterResult>
  setupCICD(config: CloudAdapterConfig):               Promise<AdapterResult>
  wireMonitoring(config, provider):                    Promise<AdapterResult>
  teardown(config: CloudAdapterConfig):                Promise<void>
}
```

### Factory

```typescript
// src/lib/adapters/index.ts
export function getAdapter(provider: CloudProvider): CloudAdapter {
  switch (provider) {
    case 'AWS':   return new AWSAdapter()
    case 'Azure': return new AzureAdapter()
    case 'GCP':   return new GCPAdapter()
  }
}

// Multi-cloud: run all providers in parallel
export async function runAcrossProviders<T>(
  providers: CloudProvider[],
  fn: (adapter, provider) => Promise<T>
): Promise<Record<CloudProvider, T>> {
  const results = await Promise.all(
    providers.map(p => fn(getAdapter(p), p).then(r => [p, r]))
  )
  return Object.fromEntries(results)
}
```

### AWS Adapter Implementation (key methods)

**Infrastructure:** Runs `terraform apply` as a child process, parses JSON outputs
```typescript
execSync(`terraform -chdir=${tfDir} apply ${vars} -auto-approve`)
const tf = JSON.parse(execSync(`terraform -chdir=${tfDir} output -json`))
// Returns: { s3BucketName, sagemakerDomainId, iamRoleArn, vpcId }
```

**Repository:** GitHub API — creates repo from template (or blank) with branch protection
```typescript
await fetch(`https://api.github.com/orgs/${org}/repos`, {
  method: 'POST', body: JSON.stringify({ name: config.projectName, private: true })
})
```

**Monitoring:** Grafana Cloud API + Datadog API — creates dashboards from JSON templates stored in `src/lib/monitoring-templates/`
```typescript
// Replaces ${project_name} and ${project_id} placeholders in the template JSON
const dashboard = JSON.parse(
  JSON.stringify(template).replace(/\${project_name}/g, config.projectName)
)
await fetch(`${grafanaUrl}/api/dashboards/db`, {
  method: 'POST', body: JSON.stringify({ dashboard, overwrite: true })
})
```

---

## 7. State Management

### Server-Side State (PostgreSQL via Prisma)
The **single source of truth** for everything:
- Project status transitions
- Step form data (stored as JSON blob per step)
- Pipeline run status + step outputs (stored as JSON blob per step)
- Governance item statuses + evidence
- AI registry entries
- Value metrics

### Client-Side State (Zustand)
Only used for **UI-local ephemeral state**:
```typescript
// src/store/useProjectStore.ts
interface ProjectStore {
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  activeFilter: string | null
  setActiveFilter: (filter: string | null) => void
}
```

**Why not Zustand for form state?** Each approval step form saves to the DB on every change (debounced 500ms) via `PATCH /api/projects/[id]/steps/[step]`. This means a browser refresh never loses form progress.

### Data Fetching Pattern
- **Server components:** `await prisma.xxx.findXxx()` directly — no API round-trip
- **Client components:** `fetch('/api/...')` in `useEffect` — standard REST
- **Live updates:** `setInterval` polling for pipeline (1.5s) and monitoring (30s)

---

## 8. Database Write Pattern (Transactions)

Critical multi-step writes use `prisma.$transaction()`:

```typescript
// createProject: atomically creates Project + 5 ProjectSteps
const project = await prisma.$transaction(async tx => {
  const p = await tx.project.create({ data: projectData })
  await tx.projectStep.createMany({ data: STEPS.map(s => ({ ...s, projectId: p.id })) })
  return p
})

// approveStep: atomically approves step + updates project status + bootstraps governance
await prisma.$transaction(async tx => {
  await tx.projectStep.updateMany({ where: { projectId, stepNumber }, data: { status: 'APPROVED' } })
  const allSteps = await tx.projectStep.findMany({ where: { projectId } })
  if (allSteps.every(s => s.status === 'APPROVED')) {
    await tx.project.update({ where: { id: projectId }, data: { status: 'APPROVED' } })
    await bootstrapGovernanceChecklist(tx, projectId)  // creates 6 governance items
  }
})
```

---

## 9. AI Pattern Detection (Domain → ML Pattern Mapping)

The pattern selection engine (step 6) maps the project domain to a pre-built ML pattern catalog:

```typescript
const patterns: Record<string, string> = {
  HEALTHCARE:       'ml-classification',   // diagnostic models
  FINANCE:          'ml-forecasting',      // risk/fraud/forecasting
  OPERATIONS:       'ml-forecasting',      // demand/supply forecasting
  SUPPLY_CHAIN:     'ml-forecasting',      // inventory/logistics
  CUSTOMER_SERVICE: 'nlp-classification',  // intent/routing
  HR:               'ml-recommendation',   // matching/ranking
  MARKETING:        'ml-recommendation',   // personalization
  OTHER:            'ml-general',
}
```

This pattern selection drives which Terraform modules are applied (e.g., SageMaker Pipeline boilerplate for `ml-forecasting`) and which golden evaluation datasets are loaded (step 10).

---

## 10. Error Handling and Recovery

### Worker Error Handling

When a pipeline step fails:
1. `PipelineStepRun.status` → `FAILED`, `errorMessage` set
2. `PipelineRun.overallStatus` → `FAILED`
3. `Project.status` → reverted to `APPROVED` (not running)
4. BullMQ retries up to 3 times with exponential backoff
5. After 3 failures, job moves to dead-letter queue

### API Error Responses

All API routes return structured errors:
```typescript
return NextResponse.json(
  { error: { fieldErrors: zodError.flatten().fieldErrors } },
  { status: 422 }
)
```

### Frontend Error States

`PipelineView` shows per-step error messages inline:
```tsx
{run?.errorMessage && (
  <p className="text-xs text-red-600 mt-1 font-medium">{run.errorMessage}</p>
)}
```
