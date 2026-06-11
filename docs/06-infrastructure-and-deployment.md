# Infrastructure and Deployment

## Local Development

### Prerequisites

- Node.js 20+
- Docker Desktop (for PostgreSQL + Redis)
- npm or pnpm

### Setup

```bash
cd ai-factory-dashboard

# 1. Install dependencies
npm install

# 2. Copy environment template
cp .env.example .env.local

# 3. Start supporting services
docker-compose up -d

# 4. Apply database schema and generate client
npx prisma db push
npx prisma generate

# 5. Start the Next.js dev server (Turbopack)
npm run dev
# → http://localhost:3000

# 6. In a second terminal — start the BullMQ worker
npx tsx src/worker/index.ts
```

> **Turbopack note:** `next dev` uses Turbopack by default. If you see unexpected 404s on valid routes, clear the cache: `pkill -f "next dev" && rm -rf .next && npm run dev`

---

## Environment Variables

### Required for all environments

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | Prisma connection string. `file:./dev.db` for SQLite, `postgresql://...` for Postgres |
| `NEXTAUTH_SECRET` | Random secret for JWT signing. `openssl rand -base64 32` |
| `NEXTAUTH_URL` | Full URL of the app. `http://localhost:3000` in dev |
| `REDIS_URL` | BullMQ connection. `redis://localhost:6379` |

### Cloud credentials (optional in dev with MOCK_ADAPTERS=true)

**AWS:**
| Variable | Description |
|----------|-------------|
| `AWS_ACCESS_KEY_ID` | IAM user with SageMaker, S3, ECR, IAM permissions |
| `AWS_SECRET_ACCESS_KEY` | Corresponding secret |
| `AWS_REGION` | Target region, e.g. `us-east-1` |

**Azure:**
| Variable | Description |
|----------|-------------|
| `AZURE_SUBSCRIPTION_ID` | Azure subscription |
| `AZURE_TENANT_ID` | AAD tenant |
| `AZURE_CLIENT_ID` | Service principal client ID |
| `AZURE_CLIENT_SECRET` | Service principal client secret |

**GCP:**
| Variable | Description |
|----------|-------------|
| `GCP_PROJECT_ID` | GCP project ID |
| `GCP_REGION` | e.g. `us-central1` |
| `GOOGLE_APPLICATION_CREDENTIALS` | Path to service account key JSON |

### GitHub (for repository creation in step 9)

| Variable | Description |
|----------|-------------|
| `GITHUB_TOKEN` | Personal access token with `repo` and `workflow` scopes |
| `GITHUB_ORG` | GitHub org to create repos under |
| `GITHUB_TEMPLATE_REPO` | Optional template repo to clone for new projects |

### Monitoring integrations

| Variable | Description |
|----------|-------------|
| `GRAFANA_URL` | Grafana Cloud or self-hosted URL, e.g. `https://yourorg.grafana.net` |
| `GRAFANA_API_KEY` | Service account token with dashboard create permissions |
| `DATADOG_API_KEY` | Datadog API key |
| `DATADOG_APP_KEY` | Datadog application key |
| `MONITORING_STACK` | `grafana` \| `datadog` \| `both`. Default: `grafana` |

### Notifications

| Variable | Description |
|----------|-------------|
| `SLACK_WEBHOOK_URL` | Incoming webhook URL for governance gate notifications |
| `RESEND_API_KEY` | Resend.com API key for email notifications |
| `NOTIFICATION_EMAIL_FROM` | Sender address, e.g. `noreply@example.com` |
| `NOTIFICATION_EMAIL_TO` | Governance approver email address |

### Development overrides

| Variable | Default | Description |
|----------|---------|-------------|
| `MOCK_ADAPTERS` | `false` | Skip real cloud API calls; return mock outputs |
| `TERRAFORM_DRY_RUN` | `false` | `terraform plan` only — no apply |
| `APPROVED_VENDORS` | (empty) | Comma-separated list of approved vendor names for step 8 build/buy check |

---

## Docker Compose

The `docker-compose.yml` in the project root starts all four services:

```yaml
services:
  app:
    build: .
    ports: ["3000:3000"]
    environment:
      DATABASE_URL: postgresql://aifactory:aifactory@db:5432/aifactory
      REDIS_URL: redis://redis:6379
    depends_on: [db, redis]

  worker:
    build: .
    command: ["node", "dist/worker/index.js"]
    environment:
      DATABASE_URL: postgresql://aifactory:aifactory@db:5432/aifactory
      REDIS_URL: redis://redis:6379
    depends_on: [db, redis]

  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: aifactory
      POSTGRES_PASSWORD: aifactory
      POSTGRES_DB: aifactory
    volumes: ["pgdata:/var/lib/postgresql/data"]
    ports: ["5432:5432"]

  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]

volumes:
  pgdata:
```

To start without the app (just infra for local dev):
```bash
docker-compose up -d db redis
```

---

## Production Deployment (Standalone)

The Next.js app is configured for [standalone output](https://nextjs.org/docs/app/api-reference/next-config-js/output):

```typescript
// next.config.ts
const config = {
  output: 'standalone',
  serverExternalPackages: ['@prisma/client', 'better-sqlite3', 'bullmq'],
  turbopack: { root: __dirname },
}
```

`output: 'standalone'` bundles only the necessary Node.js modules, producing a minimal `dist/` that can run with just `node server.js`.

**Prisma is excluded from bundling** (`serverExternalPackages`) because it requires native binaries for SQLite (`better-sqlite3`) and uses dynamic `require()` for the query engine.

**BullMQ is excluded** because it uses Node.js `worker_threads` internally, which webpack cannot safely tree-shake.

### Build and run:

```bash
npm run build          # → .next/standalone/
cd .next/standalone
node server.js         # app on :3000

# Worker (separate process)
node dist/worker/index.js
```

---

## Cloud Adapter: AWS

### Infrastructure provisioned (Step 7)

Terraform module located in `src/lib/terraform/aws/`:

**Resources created:**
| Resource | Purpose |
|----------|---------|
| `aws_vpc` + subnets | Isolated network for the ML environment |
| `aws_s3_bucket` | Data storage and model artifact store |
| `aws_sagemaker_domain` | ML workspace |
| `aws_sagemaker_user_profile` | Per-user access |
| `aws_iam_role` + policy attachment | `AmazonSageMakerFullAccess` for the domain |
| `aws_ecr_repository` | Container registry for model images |

**Terraform variables injected:**
```hcl
variable "project_name" {}
variable "project_id" {}
variable "environment" {}    # "staging" | "production"
```

**How it's called:**
```typescript
// src/lib/adapters/aws.ts
const vars = `-var="project_name=${slug}" -var="project_id=${id}" -var="environment=production"`
execSync(`terraform -chdir=${tfDir} apply ${vars} -auto-approve`, {
  timeout: 300_000,  // 5 min timeout
  env: { ...process.env }
})
const outputs = JSON.parse(execSync(`terraform -chdir=${tfDir} output -json`).toString())
```

With `TERRAFORM_DRY_RUN=true`, `plan` is substituted for `apply`.

### CI/CD triggered (Step 12)

GitHub Actions workflow dispatch:
```typescript
await fetch(`https://api.github.com/repos/${org}/${repo}/actions/workflows/cicd.yml/dispatches`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}` },
  body: JSON.stringify({ ref: 'main', inputs: { environment: 'production' } })
})
```

### Monitoring wired (Step 14)

Dashboard templates stored in `src/lib/monitoring-templates/`:
- `grafana.json` — 6-panel dashboard: prediction volume, latency p95, data drift, accuracy, error rate, cost
- `datadog.json` — equivalent panels in Datadog format

Template variable substitution:
```typescript
const template = JSON.parse(
  JSON.stringify(rawTemplate)
    .replace(/\${project_name}/g, config.projectName)
    .replace(/\${project_id}/g, config.projectId)
)
```

---

## Cloud Adapter: Azure

Implements the same `CloudAdapter` interface as AWS.

**Infrastructure:** Azure ML workspace, Azure Data Lake Storage Gen2, Azure Container Registry, AKS cluster.

**CI/CD:** Azure DevOps pipeline trigger via REST API.

**Monitoring:** Azure Monitor dashboard creation.

---

## Cloud Adapter: GCP

**Infrastructure:** Vertex AI workbench, GCS bucket, Artifact Registry, GKE cluster.

**CI/CD:** Cloud Build trigger dispatch.

**Monitoring:** Cloud Operations (Stackdriver) dashboard.

---

## Multi-Cloud Execution

When a project selects multiple cloud providers (e.g., `["AWS", "GCP"]`), all adapter calls run in parallel:

```typescript
// src/lib/adapters/index.ts
export async function runAcrossProviders<T>(
  providers: CloudProvider[],
  fn: (adapter: CloudAdapter, provider: CloudProvider) => Promise<T>
): Promise<Record<CloudProvider, T>> {
  const results = await Promise.all(
    providers.map(p => fn(getAdapter(p), p).then(r => [p, r] as const))
  )
  return Object.fromEntries(results) as Record<CloudProvider, T>
}
```

The output JSON in `PipelineStepRun.output` contains a key per provider:
```json
{
  "AWS": { "success": true, "outputs": { "s3BucketName": "...", ... } },
  "GCP": { "success": true, "outputs": { "gcsBucketName": "...", ... } }
}
```

---

## Database Migrations

The project uses `prisma db push` (schema push) in development, which is suitable for SQLite and rapid iteration. For production PostgreSQL:

```bash
# Generate migration from schema changes
npx prisma migrate dev --name describe_the_change

# Apply migrations in production
npx prisma migrate deploy
```

The generated migrations go in `prisma/migrations/` and should be committed.

---

## Security Considerations

1. **JWT secret** — `NEXTAUTH_SECRET` must be at least 32 bytes of random entropy. Never commit it.
2. **Cloud credentials** — IAM roles/service accounts should follow least-privilege. The Terraform IAM role only needs SageMaker + S3 + ECR in the target account.
3. **GITHUB_TOKEN** — Use a fine-grained PAT scoped to only the target org, with `repo` write and `workflow` permissions.
4. **Redis** — In production, use Redis with TLS (`rediss://`) and AUTH password.
5. **Database** — Use connection pooling (PgBouncer or Prisma Accelerate) in production. The SQLite dev database should never be used in production.
6. **Command injection** — Terraform is called via `execSync` with a fixed template directory and sanitized variable values. The `slug` is derived from `projectName.replace(/[^a-z0-9-]/g, '-').slice(0, 40)` before being passed as a Terraform variable.
