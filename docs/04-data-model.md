# Data Model

## Entity Relationship Diagram

```
User ─────────────────────────── approves ──────► ProjectStep
  │                                                     │
  ├── Account (OAuth)                                   │
  └── Session (JWT)                                     │
                                                        │
Project ──────────────────────────────────────────────┤
  │                                                     │
  ├──< ProjectStep (1..5)  ←─────────────────── via projectId
  │
  ├──< PipelineRun ──────< PipelineStepRun (6..14)
  │
  ├──< GovernanceItem (6 items)
  │
  ├──  AiRegistryEntry (1, created at step 14)
  │
  └──< ValueMetric (0..many, tracked post-production)
  
  RegistrySequence (singleton counter for registry IDs)
```

---

## Project

Central entity. Every AI initiative is a Project.

```prisma
model Project {
  id               String        @id @default(cuid())
  name             String
  domain           ProjectDomain  // HEALTHCARE | FINANCE | OPERATIONS | ...
  priority         Priority       // CRITICAL | HIGH | MEDIUM | LOW
  businessOwner    String
  technicalOwner   String
  problemStatement String
  expectedOutcome  String
  cloudStack       Json           // ["AWS"] or ["AWS","GCP"] etc.
  status           ProjectStatus  @default(INTAKE)
  createdAt        DateTime       @default(now())
  updatedAt        DateTime       @updatedAt
}
```

### Project Status Transitions

```
INTAKE → IN_REVIEW → APPROVED → PIPELINE_RUNNING → IN_PRODUCTION → RETIRED
          (any step    (all 5     (trigger          (pipeline       (manual)
           IN_REVIEW)  APPROVED)   clicked)         COMPLETED)
```

If a pipeline run fails, status reverts to `APPROVED`.

---

## ProjectStep (Steps 1–5)

One row per step per project. Created automatically when the project is created.

```prisma
model ProjectStep {
  id          String     @id @default(cuid())
  projectId   String
  stepNumber  Int        // 1–5
  stepName    StepName   // INTAKE | VALUE_HYPOTHESIS | FEASIBILITY | RISK_CLASSIFICATION | DATA_READINESS
  status      StepStatus @default(PENDING)
  approverId  String?    // User.id of the person who approved/rejected
  approvedAt  DateTime?
  formData    Json?      // the full form fields stored as a JSON blob
  notes       String?    // approver's notes on rejection
  submittedAt DateTime?
  updatedAt   DateTime   @updatedAt
}
```

### Step Status Transitions

```
PENDING → IN_REVIEW → APPROVED
                   ↘ REJECTED → (back to PENDING for resubmission)
```

The `formData` JSON blob holds the full typed form for that step. For example, the Risk Classification step stores:
```json
{
  "riskTier": "Tier2-High",
  "impactedPopulation": "1000-10000",
  "decisionReversibility": "Partially Reversible",
  "humanOversightLevel": "Human in Loop",
  "biasRiskAreas": ["Age", "Geography"],
  "regulatoryFrameworks": ["GDPR", "EU AI Act"],
  "explainabilityRequired": true,
  "adversarialRiskAssessed": false,
  "riskMitigationPlan": "...",
  "residualRiskAcceptance": "Requires Monitoring",
  "approvalRequiredFrom": ["CISO", "Legal", "DPO"]
}
```

---

## PipelineRun

Represents one execution of the automated pipeline.

```prisma
model PipelineRun {
  id            String         @id @default(cuid())
  projectId     String
  triggeredBy   String         // User.id who clicked "Trigger Pipeline"
  triggeredAt   DateTime       @default(now())
  completedAt   DateTime?
  overallStatus PipelineStatus @default(QUEUED)
  jobId         String?        @unique  // BullMQ job ID
}

enum PipelineStatus {
  QUEUED      // created, waiting for worker to pick up
  RUNNING     // worker is executing
  COMPLETED   // all 9 steps DONE
  FAILED      // a step threw an unrecoverable error
  PAUSED      // waiting at step 11 governance gate
}
```

A project can have multiple `PipelineRun` records (re-runs after failures), but only one can be active at a time (`overallStatus IN (QUEUED, RUNNING, PAUSED)` — enforced in `pipelineService.ts`).

---

## PipelineStepRun (Steps 6–14)

One row per pipeline step per run. Created atomically with the PipelineRun.

```prisma
model PipelineStepRun {
  id            String             @id @default(cuid())
  pipelineRunId String
  stepNumber    Int                // 6–14
  stepName      String             // "Pattern selection", "Infrastructure provisioning", etc.
  status        PipelineStepStatus @default(WAITING)
  startedAt     DateTime?
  completedAt   DateTime?
  output        Json?              // adapter outputs — ARNs, URLs, etc.
  errorMessage  String?
  retryCount    Int                @default(0)
}

enum PipelineStepStatus {
  WAITING       // not yet started
  RUNNING       // worker is executing this step
  DONE          // completed successfully
  FAILED        // threw an error (retries exhausted)
  NEEDS_REVIEW  // step 11 paused waiting for human
  SKIPPED       // skipped (e.g. re-run starts from step 12)
}
```

### Example `output` JSON for Step 7 (Infrastructure):

```json
{
  "AWS": {
    "success": true,
    "outputs": {
      "s3BucketName": "ai-factory-claims-fraud-a1b2c3d4",
      "sagemakerDomainId": "d-1234567890ab",
      "iamRoleArn": "arn:aws:iam::123456789:role/ai-factory-sagemaker-claims-fraud",
      "vpcId": "vpc-0a1b2c3d4e5f6g7h"
    }
  }
}
```

---

## GovernanceItem

Six items auto-created per project when all 5 steps are approved. Represent the governance checklist shown on the Governance tab.

```prisma
model GovernanceItem {
  id         String             @id @default(cuid())
  projectId  String
  checkName  String             // "AI registry entry created", "Risk classification approved", etc.
  category   GovernanceCategory // REGISTRY | RISK | PRIVACY | SECURITY | MODEL_CARD | RELEASE
  status     GovernanceStatus   @default(PENDING)
  evidence   String?            // link to evidence document, ticket, PR, etc.
  reviewedBy String?            // name or email of reviewer
  reviewedAt DateTime?
  dueDate    DateTime?
  notes      String?
}

enum GovernanceCategory { REGISTRY  RISK  PRIVACY  SECURITY  MODEL_CARD  RELEASE }
enum GovernanceStatus   { PENDING  IN_REVIEW  APPROVED  FAILED  NOT_APPLICABLE }
```

**Auto-bootstrapped items:**

| # | Check Name | Category |
|---|-----------|----------|
| 1 | AI registry entry created | REGISTRY |
| 2 | Risk classification approved | RISK |
| 3 | Data privacy review completed | PRIVACY |
| 4 | Security review — IAM policy scan | SECURITY |
| 5 | Model card completed | MODEL_CARD |
| 6 | Production release gate approved | RELEASE |

---

## AiRegistryEntry

One entry per project (created automatically at the end of step 14). The org's central AI registry.

```prisma
model AiRegistryEntry {
  id         String    @id @default(cuid())
  projectId  String    @unique
  registryId String    @unique    // e.g. "AI-2026-0047"
  riskTier   String               // from Step 4 risk classification
  modelType  String               // "classification" | "forecasting" | "nlp" | "recommendation" | "general"
  aiPattern  String               // "ml-classification" | "ml-forecasting" | etc.
  dataOwner  String               // project.businessOwner
  deployedAt DateTime?
  retiredAt  DateTime?
  createdAt  DateTime  @default(now())
}
```

The `registryId` is generated using a singleton `RegistrySequence` table to ensure sequential, unique IDs:
```typescript
const seq = await tx.registrySequence.upsert({
  where:  { id: 1 },
  update: { lastUsed: { increment: 1 } },
  create: { id: 1, lastUsed: 1 },
})
const registryId = `AI-${year}-${String(seq.lastUsed).padStart(4, '0')}`
// → "AI-2026-0001", "AI-2026-0002", ...
```

---

## ValueMetric

Tracks ROI realization post-production. Seeded from the baseline/target set in step 2.

```prisma
model ValueMetric {
  id            String    @id @default(cuid())
  projectId     String
  metricName    String    // e.g. "Fraud Loss Per Month"
  baselineValue Float     // value before AI
  targetValue   Float     // target value
  currentValue  Float?    // actual measured value (updated periodically)
  unit          String    // "$", "%", "days", "hours", etc.
  period        String?   // "2026-Q1", "2026-06", etc.
  measuredAt    DateTime?
  source        String?   // "BI Dashboard", "Finance Report", etc.
  notes         String?
}
```

---

## Auth Tables (NextAuth.js)

Standard NextAuth.js v5 schema. The `User` model has a custom `role` field.

```prisma
model User {
  id            String    @id @default(cuid())
  email         String    @unique
  name          String
  image         String?
  role          UserRole  @default(VIEWER)
  department    String?
  emailVerified DateTime?
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  accounts      Account[]       // OAuth tokens
  sessions      Session[]       // active sessions
  approvedSteps ProjectStep[]   // steps this user has approved
}

enum UserRole { VIEWER  SUBMITTER  APPROVER  ADMIN }
```

In development, the `role` is set by the email prefix:
- `admin@...` → ADMIN
- `approver@...` → APPROVER
- `submitter@...` → SUBMITTER
- anything else → VIEWER

---

## Key Indexes

All foreign keys and frequently-queried fields are indexed:

```prisma
// Project — filter by status on dashboard
@@index([status])
@@index([createdAt])

// ProjectStep — look up steps for a project
@@unique([projectId, stepNumber])
@@index([projectId])
@@index([status])

// PipelineRun — find active runs
@@index([projectId])
@@index([overallStatus])

// PipelineStepRun — order steps in a run
@@unique([pipelineRunId, stepNumber])
@@index([pipelineRunId])

// GovernanceItem — filter by status
@@index([projectId])
@@index([status])

// ValueMetric — order metrics for a project
@@index([projectId])
```
