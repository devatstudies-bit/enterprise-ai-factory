import { prisma } from '@/lib/db'
import { enqueuePipelineRun } from '@/lib/queue'
import { PIPELINE_STEPS } from '@/types'
import type { CloudProvider } from '@/types'

export async function triggerPipeline(projectId: string, triggeredBy: string) {
  const project = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    include: { steps: true },
  })

  const allApproved = project.steps.length === 5 && project.steps.every(s => s.status === 'APPROVED')
  if (!allApproved) throw new Error('All 5 approval steps must be APPROVED before triggering the pipeline.')

  const existing = await prisma.pipelineRun.findFirst({
    where: { projectId, overallStatus: { in: ['QUEUED', 'RUNNING', 'PAUSED'] } },
  })
  if (existing) throw new Error('A pipeline run is already active for this project.')

  const riskStep = project.steps.find(s => s.stepName === 'RISK_CLASSIFICATION')
  const riskTier = (riskStep?.formData as Record<string, unknown> | null)?.riskTier as string ?? 'Tier3-Medium'

  const run = await prisma.$transaction(async tx => {
    const run = await tx.pipelineRun.create({
      data: {
        projectId,
        triggeredBy,
        overallStatus: 'QUEUED',
        steps: {
          create: PIPELINE_STEPS.map(s => ({
            stepNumber: s.number,
            stepName:   s.name,
            status:     'WAITING',
          })),
        },
      },
    })

    await tx.project.update({ where: { id: projectId }, data: { status: 'PIPELINE_RUNNING' } })
    return run
  })

  const monitoringStack = (process.env.MONITORING_STACK ?? 'both') as 'grafana' | 'datadog' | 'both'

  const jobId = await enqueuePipelineRun({
    runId:          run.id,
    projectId,
    projectName:    project.name,
    cloudStack:     project.cloudStack as CloudProvider[],
    riskTier,
    aiPattern:      detectAiPattern(project),
    monitoringStack,
    region:         inferRegion(project.cloudStack as CloudProvider[]),
  })

  await prisma.pipelineRun.update({ where: { id: run.id }, data: { jobId } })

  return run
}

export async function getPipelineStatus(runId: string) {
  return prisma.pipelineRun.findUnique({
    where:   { id: runId },
    include: { steps: { orderBy: { stepNumber: 'asc' } } },
  })
}

export async function approveGovernanceGate(runId: string, approverId: string) {
  const run = await prisma.pipelineRun.findUniqueOrThrow({
    where:   { id: runId },
    include: { steps: true, project: true },
  })

  const gateStep = run.steps.find(s => s.stepNumber === 11)
  if (!gateStep || gateStep.status !== 'NEEDS_REVIEW') {
    throw new Error('Governance gate is not awaiting review.')
  }

  await prisma.pipelineStepRun.updateMany({
    where: { pipelineRunId: runId, stepNumber: 11 },
    data:  { status: 'DONE', completedAt: new Date() },
  })

  // Re-enqueue from step 12 — the worker resumes automatically from WAITING steps
  const monitoringStack = (process.env.MONITORING_STACK ?? 'both') as 'grafana' | 'datadog' | 'both'
  const project = run.project

  await enqueuePipelineRun({
    runId:          runId,
    projectId:      run.projectId,
    projectName:    project.name,
    cloudStack:     project.cloudStack as CloudProvider[],
    riskTier:       'Tier3-Medium',
    aiPattern:      detectAiPattern(project),
    monitoringStack,
    region:         inferRegion(project.cloudStack as CloudProvider[]),
  })
}

function detectAiPattern(project: { domain: string; name: string }): string {
  const domain = project.domain.toLowerCase()
  if (domain === 'finance') return 'ml-forecasting'
  if (domain === 'healthcare') return 'ml-classification'
  if (domain === 'operations' || domain === 'supply_chain') return 'ml-forecasting'
  if (domain === 'customer_service') return 'nlp-classification'
  if (domain === 'hr' || domain === 'marketing') return 'ml-recommendation'
  return 'ml-general'
}

function inferRegion(cloudStack: CloudProvider[]): string {
  if (cloudStack.includes('AWS'))   return process.env.AWS_DEFAULT_REGION  ?? 'us-east-1'
  if (cloudStack.includes('Azure')) return process.env.AZURE_DEFAULT_REGION ?? 'eastus'
  if (cloudStack.includes('GCP'))   return process.env.GCP_DEFAULT_REGION   ?? 'us-central1'
  return 'us-east-1'
}
