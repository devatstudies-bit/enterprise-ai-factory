# API Reference

All API routes are under `/api/`. All routes except `/api/auth/*` require an authenticated session (JWT cookie). Role-based access is enforced per endpoint.

---

## Authentication

Session cookie (`authjs.session-token`) is automatically sent with same-origin requests. No explicit `Authorization` header is needed for browser clients.

For server-to-server or testing use the NextAuth session endpoint:
```
POST /api/auth/callback/credentials
Body: { email, password }
```

---

## Projects

### `GET /api/projects`

Returns all projects visible to the current user.

**Auth:** Any authenticated role

**Query params:**
| Param | Values | Default |
|-------|--------|---------|
| `status` | `INTAKE \| IN_REVIEW \| APPROVED \| PIPELINE_RUNNING \| IN_PRODUCTION \| RETIRED` | (all) |
| `domain` | any ProjectDomain | (all) |
| `priority` | `CRITICAL \| HIGH \| MEDIUM \| LOW` | (all) |

**Response `200`:**
```json
{
  "projects": [
    {
      "id": "cmq932d9d0000zam4u7opqx8b",
      "name": "Claims Fraud Detector",
      "domain": "FINANCE",
      "priority": "HIGH",
      "status": "APPROVED",
      "businessOwner": "Jane Smith",
      "technicalOwner": "Bob Lee",
      "cloudStack": ["AWS"],
      "createdAt": "2026-06-01T10:00:00Z",
      "updatedAt": "2026-06-10T14:30:00Z",
      "_count": { "steps": 5 },
      "steps": [
        { "stepNumber": 1, "status": "APPROVED" },
        { "stepNumber": 2, "status": "APPROVED" },
        { "stepNumber": 3, "status": "APPROVED" },
        { "stepNumber": 4, "status": "APPROVED" },
        { "stepNumber": 5, "status": "APPROVED" }
      ]
    }
  ]
}
```

---

### `POST /api/projects`

Creates a new project with 5 steps initialized as `PENDING`.

**Auth:** SUBMITTER, APPROVER, ADMIN

**Request body:**
```json
{
  "name": "Claims Fraud Detector",
  "domain": "FINANCE",
  "priority": "HIGH",
  "businessOwner": "Jane Smith",
  "technicalOwner": "Bob Lee",
  "problemStatement": "We currently have 3.2% fraud rate costing $2M/month...",
  "expectedOutcome": "Reduce fraud rate below 0.5%",
  "cloudStack": ["AWS"]
}
```

**Validation (Zod):**
- `name` — non-empty string
- `domain` — enum member
- `priority` — enum member
- `problemStatement` — min 50 characters
- `cloudStack` — non-empty array of cloud provider strings

**Response `201`:**
```json
{
  "project": { "id": "...", "name": "...", "status": "INTAKE", ... }
}
```

**Response `422`:**
```json
{
  "error": {
    "fieldErrors": {
      "problemStatement": ["String must contain at least 50 character(s)"]
    }
  }
}
```

---

### `GET /api/projects/[id]`

Returns a single project with all steps, pipeline runs, governance items, and value metrics.

**Auth:** Any authenticated role

**Response `200`:**
```json
{
  "project": {
    "id": "...",
    "name": "...",
    "status": "PIPELINE_RUNNING",
    "steps": [ { "stepNumber": 1, "status": "APPROVED", "formData": {...}, "approvedAt": "..." }, ... ],
    "pipelineRuns": [
      {
        "id": "run-id",
        "overallStatus": "RUNNING",
        "triggeredAt": "...",
        "steps": [ { "stepNumber": 6, "status": "DONE", "output": {...} }, ... ]
      }
    ],
    "governanceItems": [ { "id": "...", "checkName": "...", "status": "PENDING" }, ... ],
    "valueMetrics": []
  }
}
```

**Response `404`:** `{ "error": "Project not found" }`

---

### `PATCH /api/projects/[id]`

Updates top-level project metadata (name, problem statement, etc.).

**Auth:** SUBMITTER (own projects), ADMIN

**Request body:** Partial subset of project fields (same shape as POST minus required fields)

**Response `200`:** Updated project object

---

### `GET /api/projects/[id]/steps/[step]`

Returns the form data for a specific step (1–5).

**Auth:** Any authenticated role

**Path params:** `step` = 1–5

**Response `200`:**
```json
{
  "step": {
    "stepNumber": 4,
    "status": "IN_REVIEW",
    "formData": { "riskTier": "Tier2-High", ... },
    "submittedAt": "2026-06-10T09:00:00Z",
    "approverId": null,
    "approvedAt": null
  }
}
```

---

### `PATCH /api/projects/[id]/steps/[step]`

Saves (auto-saves) form data for a step. Does not change status.

**Auth:** SUBMITTER, APPROVER, ADMIN

**Request body:** Partial form data for that step
```json
{ "riskTier": "Tier2-High", "impactedPopulation": "1000-10000" }
```

**Response `200`:** `{ "step": { "formData": {...} } }`

---

### `POST /api/projects/[id]/approve`

Submits a step for review, or approves/rejects it.

**Auth:**
- `action: "submit"` — SUBMITTER, APPROVER, ADMIN
- `action: "approve"` or `action: "reject"` — APPROVER, ADMIN

**Request body:**
```json
{
  "stepNumber": 4,
  "action": "approve",   // "submit" | "approve" | "reject"
  "notes": "Risk classification looks complete. Approved."
}
```

**Business logic on approve:**
- If all 5 steps are now APPROVED → project status → `APPROVED`
- Governance checklist auto-bootstrapped (6 items created)

**Response `200`:** `{ "step": {...}, "project": {...} }`

**Response `403`:** `{ "error": "Forbidden" }` if role check fails

---

### `POST /api/projects/[id]/trigger`

Triggers the automated pipeline. Creates a `PipelineRun`, enqueues to Redis.

**Auth:** APPROVER, ADMIN

**Preconditions:** All 5 steps must be `APPROVED`. Only one active run allowed at a time.

**Request body:** `{}` (empty)

**Response `200`:**
```json
{ "runId": "run-cuid", "jobId": "run-cuid" }
```

**Response `409`:** `{ "error": "Pipeline already running" }`

**Response `422`:** `{ "error": "Not all steps are approved" }`

---

## Pipeline

### `GET /api/pipeline/[runId]/status`

Returns the current status of a pipeline run. Polled by `PipelineView` every 1.5 seconds.

**Auth:** Any authenticated role

**Response `200`:**
```json
{
  "run": {
    "id": "run-cuid",
    "overallStatus": "RUNNING",
    "triggeredAt": "2026-06-11T10:00:00Z",
    "completedAt": null,
    "steps": [
      {
        "stepNumber": 6,
        "stepName": "Pattern selection",
        "status": "DONE",
        "startedAt": "...",
        "completedAt": "...",
        "output": { "aiPattern": "ml-forecasting" }
      },
      {
        "stepNumber": 7,
        "stepName": "Infrastructure provisioning",
        "status": "RUNNING",
        "startedAt": "..."
      },
      { "stepNumber": 8, "stepName": "Build/buy check", "status": "WAITING" },
      ...
    ]
  }
}
```

**Response `404`:** `{ "error": "Run not found" }`

---

### `POST /api/pipeline/[runId]/approve-gate`

Approves the step 11 governance gate, re-enqueuing the pipeline from step 12.

**Auth:** APPROVER, ADMIN

**Preconditions:** Run must be in `PAUSED` status; step 11 must be in `NEEDS_REVIEW`.

**Request body:** `{}` (empty)

**Response `200`:**
```json
{ "message": "Pipeline resumed", "jobId": "run-cuid" }
```

**Response `400`:** `{ "error": "Pipeline is not paused at governance gate" }`

---

## Monitoring

### `GET /api/monitoring/[projectId]`

Returns live metrics for a project. Tries Grafana Prometheus proxy first; falls back to mock data seeded by `Date.now()`.

**Auth:** Any authenticated role

**Response `200`:**
```json
{
  "metrics": {
    "predictionVolume": 12847,
    "latencyP95": 94,
    "dataDriftScore": 0.12,
    "modelAccuracy": 0.943,
    "errorRate": 0.002,
    "monthlyCost": 3420
  },
  "source": "mock",
  "collectedAt": "2026-06-11T10:30:00Z"
}
```

`source` is `"grafana"` when the real Prometheus proxy responds; `"mock"` otherwise.

---

## Governance

### `GET /api/governance/[projectId]`

Returns all governance items for a project.

**Auth:** Any authenticated role

**Response `200`:**
```json
{
  "items": [
    {
      "id": "gov-cuid",
      "checkName": "AI registry entry created",
      "category": "REGISTRY",
      "status": "APPROVED",
      "evidence": "AI-2026-0047",
      "reviewedBy": "compliance@example.com",
      "reviewedAt": "2026-06-11T09:00:00Z"
    },
    ...
  ]
}
```

---

### `PATCH /api/governance/[projectId]/[itemId]`

Updates a governance item (status, evidence, notes).

**Auth:** APPROVER, ADMIN

**Request body:**
```json
{
  "status": "APPROVED",
  "evidence": "https://jira.example.com/AICOMP-123",
  "reviewedBy": "Jane Compliance",
  "notes": "DPO sign-off received on 2026-06-10"
}
```

**Response `200`:** `{ "item": {...} }`

---

## Error Codes Summary

| Code | Meaning |
|------|---------|
| 200 | OK |
| 201 | Created |
| 303 | Redirect (auth sign-in Server Action) |
| 400 | Bad request — precondition not met (run not paused, etc.) |
| 401 | No session — redirect to sign-in |
| 403 | Forbidden — authenticated but wrong role |
| 404 | Resource not found |
| 409 | Conflict — duplicate active pipeline run |
| 422 | Unprocessable — Zod validation error, `fieldErrors` in body |
| 500 | Internal server error |
