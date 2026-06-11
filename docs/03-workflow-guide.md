# Workflow Guide — The 14-Step Journey

Every AI project follows the same 14-step path. Steps 1–5 are human-gated approvals. Steps 6–14 are automated and run as a background job after all 5 approvals are complete.

---

## Step 0: Create a Project

Navigate to **New Project** in the sidebar. Fill in:
- **Project Name** — descriptive, unique
- **Domain** — Healthcare / Finance / Operations / HR / Marketing / Customer Service / Supply Chain / Other
- **Priority** — Critical / High / Medium / Low
- **Business Owner** — name of the business sponsor
- **Technical Owner** — name of the technical lead
- **Problem Statement** — minimum 50 characters describing the business problem
- **Expected Outcome** — what success looks like
- **Cloud Infrastructure** — select AWS, Azure, GCP, or any combination

On submit, the project is created with status `INTAKE` and all 5 steps initialized as `PENDING`.

![New Project Form](./screenshots/03-new-project.png)

---

## Phase 1: Human Approval Gates (Steps 1–5)

The approval stepper at the top of every project page shows progress:

![Project Overview with Stepper](./screenshots/04-project-overview.png)

Each step has the same pattern:
1. A **SUBMITTER** fills the form (auto-saves every 500ms)
2. They click **Submit for Review** → step status becomes `IN_REVIEW`
3. An **APPROVER** or **ADMIN** reviews and clicks **Approve** or **Reject**
4. If rejected, the submitter sees the reviewer's notes and can edit + resubmit
5. Once all 5 steps are `APPROVED`, project status moves to `APPROVED` and the pipeline trigger button appears

---

### Step 1 — Intake

Captures the formal project identity.

![Intake Step](./screenshots/05-intake.png)

**Form fields:**
| Field | Type | Notes |
|-------|------|-------|
| Domain | Select | Sets the AI pattern catalog used in step 6 |
| Priority | Select | CRITICAL / HIGH / MEDIUM / LOW |
| Business Owner | Text | Name of the business sponsor |
| Technical Owner | Text | Name of the ML/engineering lead |
| Problem Statement | Textarea | Min 50 chars |
| Expected Outcome | Textarea | What does success look like? |
| Estimated Timeline | Select | 1-3 / 3-6 / 6-12 / 12+ months |
| Estimated Budget | Number | Optional, USD |
| Stakeholders | Text | Comma-separated list |

---

### Step 2 — Value Hypothesis

Establishes the measurable business case.

![Value Hypothesis](./screenshots/06-value.png)

**Form fields:**
| Field | Type | Notes |
|-------|------|-------|
| Primary Value Driver | Select | Cost Reduction / Revenue Growth / Risk Reduction / Efficiency Gain / CX / Compliance |
| Baseline Metric Name | Text | e.g., "Fraud loss per month" |
| Baseline Value | Number | Current state measurement |
| Baseline Unit | Text | e.g., "$" or "%" or "days" |
| Target Value | Number | Where we want to get to |
| Expected ROI % | Number | Calculated return on investment |
| Time to Value | Select | 3 / 6 / 12 / 18 / 24 months |
| Success Criteria | Textarea | Specific, measurable outcomes |
| Measurement Approach | Textarea | How will we measure this? |
| KVP Statements | Textarea | Key value propositions |

---

### Step 3 — Feasibility

Technical assessment of buildability.

![Feasibility](./screenshots/07-feasibility.png)

**Form fields:**
| Field | Type | Notes |
|-------|------|-------|
| Technical Complexity | Select | Low / Medium / High / Very High |
| Data Availability | Select | Available Now / Partially Available / Needs Collection / Unknown |
| Team Capability | Select | Fully Capable / Needs Training / Needs Hire / Needs Partner |
| Build vs Buy | Select | Build / Buy / Hybrid |
| Vendor Candidates | Text | Comma-separated list of vendors being evaluated |
| Existing Integrations | Text | Systems the AI needs to connect to |
| Engineering Estimate | Number | Person-months |
| Technical Dependencies | Textarea | What else must be in place? |
| Technical Risks | Textarea | Key technical uncertainties |
| Pilot Approach | Textarea | How will you validate before full build? |
| Feasibility Score | Number | 1–10 overall assessment |

---

### Step 4 — Risk Classification

Classifies the AI system for governance purposes.

![Risk Classification](./screenshots/08-risk.png)

**Form fields:**
| Field | Type | Notes |
|-------|------|-------|
| Risk Tier | Select | **Tier1-Critical** / Tier2-High / Tier3-Medium / Tier4-Low |
| Impacted Population | Select | <100 / 100-1000 / 1000-10000 / >10000 |
| Decision Reversibility | Select | Fully / Partially / Irreversible |
| Human Oversight Level | Select | Full Human Control / Human in Loop / Human on Loop / Fully Automated |
| Bias Risk Areas | Multi-select | Race / Gender / Age / Disability / Geography / Socioeconomic |
| Regulatory Frameworks | Multi-select | GDPR / CCPA / HIPAA / SOX / PCI-DSS / EU AI Act |
| Explainability Required | Boolean | Does the model need to explain decisions? |
| Adversarial Risk Assessed | Boolean | Has red-teaming been done? |
| Risk Mitigation Plan | Textarea | How are the risks addressed? |
| Residual Risk Acceptance | Select | Acceptable / Requires Monitoring / Unacceptable |
| Approval Required From | Text | List of approvers required for this risk tier |

> **The risk tier from this step drives everything downstream:** the Terraform module configuration, the eval harness thresholds (higher tier = stricter), and the AI registry entry's risk classification.

---

### Step 5 — Data Readiness

Validates that the right data is available and governable.

![Data Readiness](./screenshots/09-data-readiness.png)

**Form fields:**
| Field | Type | Notes |
|-------|------|-------|
| Data Sources | Dynamic list | Name, type, owner, location, volume for each source |
| Total Volume (GB) | Number | Estimated combined dataset size |
| Data Quality Score | Number | 1–10 self-assessment |
| PII Present | Boolean | Does the data contain personal information? |
| PII Types | Multi-select | Name / Email / SSN / Financial / Health / Location / Biometric |
| Legal Basis for Processing | Select | Consent / Contract / Legal Obligation / Legitimate Interest / etc. |
| Data Retention (months) | Number | How long will data be kept? |
| Data Lineage Documented | Boolean | Is there a data dictionary / lineage map? |
| Labeling Required | Boolean | Does the data need annotation? |
| Labeling Approach | Select | Internal / Crowdsourcing / Expert / Semi-supervised / Not Required |
| Synthetic Data Allowed | Boolean | Can synthetic data supplement the real data? |
| Data Governance Approval | Boolean | Has the data governance team signed off? |

---

## Phase 2: Automated Pipeline (Steps 6–14)

Once all 5 steps are `APPROVED`, an APPROVER/ADMIN can click **Trigger Pipeline**. The system:
1. Creates a `PipelineRun` record (status `QUEUED`)
2. Enqueues a BullMQ job to Redis
3. The worker picks it up and executes steps sequentially

The pipeline page live-updates every 1.5 seconds while running.

![Pipeline View](./screenshots/10-pipeline.png)

---

### Step 6 — Pattern Selection

**Automated.** The worker maps the project domain to an AI pattern from the catalog:

| Domain | Pattern |
|--------|---------|
| Healthcare | `ml-classification` |
| Finance | `ml-forecasting` |
| Operations / Supply Chain | `ml-forecasting` |
| Customer Service | `nlp-classification` |
| HR / Marketing | `ml-recommendation` |
| Other | `ml-general` |

**Output stored:** `{ aiPattern, catalog: "v2.3", selectedAt }`

---

### Step 7 — Infrastructure Provisioning

**Automated.** Runs Terraform for each selected cloud provider in parallel.

**AWS provisions:**
- VPC with public/private subnets
- S3 bucket for data and model artifacts
- SageMaker Domain + User Profile
- IAM role with `AmazonSageMakerFullAccess`
- ECR repository for model containers

**Azure provisions:** (Azure ML workspace, ADLS storage, ACR, AKS cluster)

**GCP provisions:** (Vertex AI workbench, GCS bucket, Artifact Registry, GKE cluster)

**Output stored:** ARNs / resource IDs for all provisioned resources.

---

### Step 8 — Build/Buy Check

**Automated.** Validates the feasibility step's vendor candidates against the organization's approved vendor list (`APPROVED_VENDORS` environment variable or internal policy API).

**Output stored:** `{ verdict: "approved", policyVersion: "v1.2" }`

---

### Step 9 — Dev Environment

**Automated.** Creates the GitHub repository:
- Uses a template repo if `GITHUB_TEMPLATE_REPO` is set
- Sets the repo to private
- Adds description referencing the AI Factory project
- (In production) configures branch protection rules

**Output stored:** `{ repoUrl, cloneUrl, defaultBranch }`

---

### Step 10 — Eval Harness

**Automated.** Configures the evaluation framework:
- Loads golden evaluation datasets for the AI pattern
- Sets metric thresholds based on risk tier

| Risk Tier | Accuracy Threshold | Latency p95 | Drift Threshold |
|-----------|-------------------|-------------|-----------------|
| Tier 1 Critical | 0.95 | 100ms | 0.1 |
| Tier 2 High | 0.90 | 150ms | 0.2 |
| Tier 3 Medium | 0.85 | 200ms | 0.3 |
| Tier 4 Low | 0.80 | 300ms | 0.4 |

**Output stored:** `{ goldenDatasetLoaded: true, metricsConfigured: true, thresholds: {...} }`

---

### Step 11 — Governance Gate ⚠️ HUMAN CHECKPOINT

**PAUSES the pipeline.** This step cannot auto-approve.

When the worker reaches step 11:
1. Pipeline status → `PAUSED`, step status → `NEEDS_REVIEW`
2. Sends Slack message with "Review & Approve" button linking to the governance page
3. Sends email notification via Resend
4. Worker job exits

The governance page shows the automatically-bootstrapped checklist:

![Governance Page](./screenshots/12-governance.png)

**Governance checklist items:**
- AI registry entry created
- Risk classification approved
- Data privacy review completed
- Security review — IAM policy scan
- Model card completed
- Production release gate approved

Once the approver clicks **Approve & Continue** in the pipeline view, the worker resumes from step 12.

---

### Step 12 — CI/CD Pipeline

**Automated.** Creates the deployment pipeline:

**AWS:** Triggers a `workflow_dispatch` on `cicd.yml` in the GitHub repo. The workflow builds the model container, runs evaluations, deploys to staging, then gates on production approval.

**Output stored:** `{ pipelineUrl, stagingEnvironment, productionEnvironment }`

---

### Step 13 — Adoption Kit

**Automated.** Generates adoption materials:
- **Runbook URL** — links to project runbook in the dashboard
- **Training Deck URL** — stakeholder training materials
- **Feedback Form URL** — post-deployment feedback collection

**Output stored:** `{ runbookUrl, trainingDeckUrl, feedbackFormUrl, generatedAt }`

---

### Step 14 — Monitoring

**Automated.** Wires up production observability:

Based on `MONITORING_STACK` env var (`grafana` | `datadog` | `both`):

**Grafana:**
- Creates dashboard from `src/lib/monitoring-templates/grafana.json`
- Template placeholders `${project_name}` and `${project_id}` are replaced
- Panels: prediction volume, latency p95, data drift score, model accuracy, error rate, cost

**Datadog:**
- Creates dashboard from `src/lib/monitoring-templates/datadog.json`
- Same panels, Datadog's format

**Output stored:** `{ grafanaDashboardUrl, datadogDashboardUrl }`

After step 14 completes:
- `PipelineRun.overallStatus` → `COMPLETED`
- `Project.status` → `IN_PRODUCTION`
- `AiRegistryEntry` is created with a unique registry ID (e.g., `AI-2026-0047`)

---

## Post-Production: Monitoring & Value Tracking

Once in production, the monitoring tab shows live metrics:

![Monitoring](./screenshots/11-monitoring.png)

**Live metrics (refreshes every 30s):**
| Metric | Source |
|--------|--------|
| Prediction Volume | Grafana / Prometheus proxy |
| Latency p95 | Grafana / Prometheus |
| Data Drift Score | Grafana / custom metric |
| Model Accuracy | Grafana / evaluation pipeline |
| Error Rate | Grafana / application logs |
| Monthly Cost | FinOps integration |

The value metrics track ROI against the baseline set in step 2.
