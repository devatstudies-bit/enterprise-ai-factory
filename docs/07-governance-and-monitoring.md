# Governance and Monitoring

## Governance Model

### Overview

Governance in the AI Factory is a **structured, mandatory process** — not a checkbox. Every project must pass through a governance gate (step 11) before entering production. The gate cannot be auto-approved.

The governance model enforces:
1. Consistent risk classification for all AI systems
2. Mandatory human review before production deployment
3. A permanent audit trail in the AI registry
4. Post-production observability through the monitoring stack

---

### Governance Checklist

When all 5 approval steps are approved, `bootstrapGovernanceChecklist()` automatically creates 6 governance items for the project:

```typescript
// src/services/projectService.ts
async function bootstrapGovernanceChecklist(tx, projectId) {
  const items = [
    { checkName: 'AI registry entry created',       category: 'REGISTRY' },
    { checkName: 'Risk classification approved',     category: 'RISK' },
    { checkName: 'Data privacy review completed',    category: 'PRIVACY' },
    { checkName: 'Security review — IAM policy scan', category: 'SECURITY' },
    { checkName: 'Model card completed',             category: 'MODEL_CARD' },
    { checkName: 'Production release gate approved', category: 'RELEASE' },
  ]
  await tx.governanceItem.createMany({ data: items.map(i => ({ ...i, projectId })) })
}
```

All items start as `PENDING`. Approvers update each item with evidence (ticket links, document URLs, policy scan results) and mark it `APPROVED`.

![Governance Tab](./screenshots/12-governance.png)

---

### Governance Item Statuses

| Status | Meaning |
|--------|---------|
| `PENDING` | Not yet reviewed |
| `IN_REVIEW` | Under review by the governance team |
| `APPROVED` | Evidence accepted, item cleared |
| `FAILED` | Review failed — action required |
| `NOT_APPLICABLE` | Waived with documented reason |

---

### Step 11 — The Governance Gate

Step 11 is architecturally unique: it is the only pipeline step that explicitly **halts the worker process**.

**When the worker reaches step 11:**

```typescript
// src/worker/index.ts
case 11: {
  await prisma.pipelineStepRun.update({
    where: { ... },
    data: { status: 'NEEDS_REVIEW' }
  })
  await prisma.pipelineRun.update({
    where: { id: run.id },
    data: { overallStatus: 'PAUSED' }
  })
  await notifyGovernanceGate(project, run)
  return  // ← worker job ends here
}
```

The `return` is deliberate. The BullMQ job completes successfully (no failure), but no further steps execute.

**Resume flow:**

When an APPROVER/ADMIN clicks "Approve & Continue":

```typescript
// src/services/pipelineService.ts
export async function approveGovernanceGate(runId: string, approverId: string) {
  await prisma.$transaction(async tx => {
    await tx.pipelineStepRun.updateMany({
      where: { pipelineRunId: runId, stepNumber: 11 },
      data: { status: 'DONE', completedAt: new Date() }
    })
    // Pipeline status stays PAUSED until worker re-enqueues
  })
  await enqueuePipelineRun({ runId, projectId, ... })
}
```

The new BullMQ job picks up the same `runId`. The worker loop finds steps 6–11 already `DONE`, skips them, and continues from step 12.

---

### AI Registry

The AI Registry is the organization's permanent record of all production AI systems. Each entry is created automatically at the end of step 14.

**Registry ID format:** `AI-{year}-{sequence}` — e.g., `AI-2026-0047`

The sequence number is globally monotonic and conflict-free, using an atomic Prisma upsert on a singleton `RegistrySequence` table:

```typescript
// src/services/governanceService.ts
const seq = await tx.registrySequence.upsert({
  where:  { id: 1 },
  update: { lastUsed: { increment: 1 } },
  create: { id: 1, lastUsed: 1 },
  select: { lastUsed: true }
})
const year = new Date().getFullYear()
const registryId = `AI-${year}-${String(seq.lastUsed).padStart(4, '0')}`
```

**Registry entry contains:**
- Unique registry ID
- Risk tier (from step 4 form data)
- Model type and AI pattern (from step 6 output)
- Data owner (project business owner)
- Deployment date
- Link to the project in the dashboard

---

### Risk Tiers

Risk tiers are assigned in step 4 and drive every downstream governance decision:

| Tier | Label | Eval threshold (accuracy) | Latency p95 | Drift threshold | Example |
|------|-------|--------------------------|-------------|-----------------|---------|
| Tier 1 | Critical | 0.95 | 100ms | 0.10 | Medical diagnosis, credit scoring |
| Tier 2 | High | 0.90 | 150ms | 0.20 | Fraud detection, HR decisions |
| Tier 3 | Medium | 0.85 | 200ms | 0.30 | Customer churn prediction |
| Tier 4 | Low | 0.80 | 300ms | 0.40 | Content recommendation |

**Impact of risk tier:**
- **Step 10 (Eval Harness)** — configures accuracy, latency, and drift thresholds
- **Step 11 (Governance Gate)** — Tier 1 typically requires CISO + Legal + DPO sign-off (set in step 4 `approvalRequiredFrom` field)
- **AI Registry** — risk tier is prominently displayed for audit purposes

---

### Notification Configuration

Notifications are sent at the governance gate (step 11).

```typescript
// src/lib/notifications.ts
export async function notifyGovernanceGate(project, run) {
  await Promise.allSettled([
    notifySlack(project, run),
    notifyEmail(project, run),
  ])
}
```

`Promise.allSettled` ensures that a failure in Slack does not block the email (or vice versa). Both channels are best-effort.

**Slack message:**
```
🔔 Governance gate reached — Claims Fraud Detector
Risk tier: Tier2-High | Project ID: AI-Factory-xyz
Action required: Review the governance checklist and approve to continue.
[Review & Approve] → https://your-dashboard.example.com/projects/{id}/governance
```

**Email (via Resend):**
- Subject: `[AI Factory] Governance Review Required — Claims Fraud Detector`
- Body: project details, risk tier, link to governance page

**Configure notifications:**
```bash
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/T00/B00/xxx
RESEND_API_KEY=re_xxxxxxxxxx
NOTIFICATION_EMAIL_FROM=noreply@example.com
NOTIFICATION_EMAIL_TO=governance-team@example.com
```

---

## Monitoring

### Architecture

The monitoring system has two modes:

```
┌─────────────────────────────────────────────────────────┐
│  Production (real data)                                  │
│                                                          │
│  Grafana Cloud / Self-hosted Grafana                     │
│     → Prometheus data source                            │
│     → Custom ML metrics scraped from model serving      │
│     → Dashboard created by step 14 adapter             │
│                                                          │
│  Datadog                                                 │
│     → Dashboard created by step 14 adapter             │
│     → Metrics published by model serving infrastructure │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│  Development / fallback (mock data)                      │
│                                                          │
│  monitoringService.getLiveMetrics() tries:              │
│    1. GET {GRAFANA_URL}/api/datasources/proxy/1/...     │
│    2. If fails → seed mock values from Date.now()       │
└─────────────────────────────────────────────────────────┘
```

### Live Metrics

`MetricsGrid` polls `GET /api/monitoring/[projectId]` every 30 seconds and shows 6 tiles with trend indicators:

![Monitoring Tab](./screenshots/11-monitoring.png)

| Metric | Unit | Description |
|--------|------|-------------|
| Prediction Volume | count/day | Total predictions in the last 24h |
| Latency p95 | ms | 95th percentile inference time |
| Data Drift Score | 0–1 | Population Stability Index for input features |
| Model Accuracy | 0–1 | Accuracy against labeled ground truth (when available) |
| Error Rate | fraction | Fraction of requests that returned errors |
| Monthly Cost | USD | Cloud spend for the project's ML infrastructure |

**Trend indicator:** Each metric shows ↑ or ↓ by comparing to a simulated previous reading (`current * 0.95`). In production, this would compare to the previous polling window.

### Grafana Dashboard Template

The Grafana dashboard is templated in `src/lib/monitoring-templates/grafana.json`. Panels use PromQL-style queries against the ML metrics namespace:

```json
{
  "panels": [
    {
      "title": "Prediction Volume",
      "type": "stat",
      "targets": [{
        "expr": "sum(increase(ml_predictions_total{project=\"${project_id}\"}[24h]))"
      }]
    },
    {
      "title": "Latency p95",
      "type": "gauge",
      "targets": [{
        "expr": "histogram_quantile(0.95, ml_request_duration_seconds{project=\"${project_id}\"})"
      }]
    },
    ...
  ]
}
```

Placeholders `${project_name}` and `${project_id}` are replaced at provisioning time.

### Value Metrics

Separate from live operational metrics, the monitoring tab also shows **value realization** — how the project is tracking against its business case from step 2:

```
Baseline: $2M/month fraud loss
Target:   $300K/month
Current:  $420K/month (measured)
Progress: 89% of target achieved
```

Value metrics are stored in the `ValueMetric` table and can be updated by the business owner over time as measurements come in.

---

## Governance Audit Trail

The combination of the AI Registry, `ProjectStep.formData` (all form submissions stored immutably as JSON), and `GovernanceItem` statuses with evidence links provides a complete, queryable audit trail:

- **What was the risk tier?** → `ProjectStep[4].formData.riskTier`
- **Who approved the governance gate?** → `GovernanceItem[RELEASE].reviewedBy` + `reviewedAt`
- **What infrastructure was provisioned?** → `PipelineStepRun[7].output`
- **When was the model registered?** → `AiRegistryEntry.deployedAt`
- **What is the current status of every AI system?** → `AiRegistryEntry` + `Project.status`

This audit trail supports regulatory frameworks referenced in step 4 (GDPR, EU AI Act, HIPAA, SOX, CCPA).
