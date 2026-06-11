/**
 * BullMQ pipeline worker — run as a separate process:
 *   npx tsx src/worker/index.ts
 *   OR via docker-compose (see docker-compose.yml)
 */

import 'dotenv/config'
import { Worker, type Job } from 'bullmq'
import { prisma } from '@/lib/db'
import { getAdapter, runAcrossProviders } from '@/lib/adapters'
import { notifyGovernanceGate } from '@/lib/notifications'
import { getOrCreateAiRegistryEntry } from '@/services/governanceService'
import { PIPELINE_STEPS } from '@/types'
import type { BullJobPayload, CloudProvider, CloudAdapter, CloudAdapterConfig } from '@/types'

const connection = { url: process.env.REDIS_URL ?? 'redis://localhost:6379' }

const worker = new Worker<BullJobPayload>(
  'pipeline',
  async (job: Job<BullJobPayload>) => {
    const { runId, projectId, projectName, cloudStack, riskTier, aiPattern, monitoringStack, region } = job.data

    const run = await prisma.pipelineRun.findUnique({
      where:   { id: runId },
      include: { steps: { orderBy: { stepNumber: 'asc' } } },
    })

    if (!run) throw new Error(`PipelineRun ${runId} not found`)
    if (run.overallStatus === 'COMPLETED') return

    await prisma.pipelineRun.update({ where: { id: runId }, data: { overallStatus: 'RUNNING' } })

    const adapterConfig = (provider: CloudProvider): CloudAdapterConfig => ({
      provider,
      region,
      projectId,
      projectName,
      riskTier,
      aiPattern,
    })

    for (const stepDef of PIPELINE_STEPS) {
      const stepRun = run.steps.find(s => s.stepNumber === stepDef.number)
      if (!stepRun || stepRun.status === 'DONE' || stepRun.status === 'SKIPPED') continue
      if (stepRun.status === 'NEEDS_REVIEW') break // paused at governance gate

      await prisma.pipelineStepRun.updateMany({
        where: { pipelineRunId: runId, stepNumber: stepDef.number },
        data:  { status: 'RUNNING', startedAt: new Date() },
      })

      await job.updateProgress((stepDef.number - 6) / 9 * 100)

      try {
        let output: Record<string, unknown> = {}

        switch (stepDef.number) {
          case 6:  output = await runPatternSelection(projectId); break
          case 7:  output = await runInfraProvisioning(cloudStack, adapterConfig); break
          case 8:  output = await runBuildBuyCheck(projectName); break
          case 9:  output = await runDevEnvironment(cloudStack, adapterConfig); break
          case 10: output = await runEvalHarness(projectId, riskTier); break

          case 11: {
            // Governance gate — pause, notify, and stop the loop
            await prisma.pipelineStepRun.updateMany({
              where: { pipelineRunId: runId, stepNumber: 11 },
              data:  { status: 'NEEDS_REVIEW' },
            })
            await prisma.pipelineRun.update({ where: { id: runId }, data: { overallStatus: 'PAUSED' } })

            const baseUrl = process.env.AUTH_URL ?? 'http://localhost:3000'
            await notifyGovernanceGate({
              projectId,
              projectName,
              runId,
              approvalUrl: `${baseUrl}/projects/${projectId}/governance?runId=${runId}`,
            })
            return // worker job ends here; re-enqueued after human approves
          }

          case 12: output = await runCICD(cloudStack, adapterConfig); break
          case 13: output = await runAdoptionKit(projectId, projectName); break
          case 14: output = await runMonitoring(cloudStack, adapterConfig, monitoringStack); break
        }

        await prisma.pipelineStepRun.updateMany({
          where: { pipelineRunId: runId, stepNumber: stepDef.number },
          data:  { status: 'DONE', completedAt: new Date(), output: output as never },
        })

      } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : String(err)
        await prisma.pipelineStepRun.updateMany({
          where: { pipelineRunId: runId, stepNumber: stepDef.number },
          data:  { status: 'FAILED', errorMessage, retryCount: { increment: 1 } },
        })
        await prisma.pipelineRun.update({ where: { id: runId }, data: { overallStatus: 'FAILED' } })
        await prisma.project.update({ where: { id: projectId }, data: { status: 'APPROVED' } })
        throw err
      }
    }

    await prisma.pipelineRun.update({
      where: { id: runId },
      data:  { overallStatus: 'COMPLETED', completedAt: new Date() },
    })
    await prisma.project.update({ where: { id: projectId }, data: { status: 'IN_PRODUCTION' } })
  },
  {
    connection,
    concurrency: 5,
    limiter: { max: 10, duration: 1000 },
  }
)

// ─── Step implementations ─────────────────────────────────────────────────────

async function runPatternSelection(projectId: string) {
  const project = await prisma.project.findUniqueOrThrow({ where: { id: projectId } })
  const patterns: Record<string, string> = {
    HEALTHCARE:       'ml-classification',
    FINANCE:          'ml-forecasting',
    OPERATIONS:       'ml-forecasting',
    SUPPLY_CHAIN:     'ml-forecasting',
    CUSTOMER_SERVICE: 'nlp-classification',
    HR:               'ml-recommendation',
    MARKETING:        'ml-recommendation',
    OTHER:            'ml-general',
  }
  const pattern = patterns[project.domain] ?? 'ml-general'
  return { aiPattern: pattern, catalog: 'v2.3', selectedAt: new Date().toISOString() }
}

async function runInfraProvisioning(
  cloudStack: CloudProvider[],
  configFor: (p: CloudProvider) => CloudAdapterConfig
) {
  const results = await runAcrossProviders(
    cloudStack,
    (adapter: CloudAdapter, p: CloudProvider) => adapter.provisionInfrastructure(configFor(p))
  )
  return results as Record<string, unknown>
}

async function runBuildBuyCheck(projectName: string) {
  // Check approved vendor list; could call an internal policy API
  await new Promise(r => setTimeout(r, 400))
  return { verdict: 'approved', policyVersion: 'v1.2', checkedAt: new Date().toISOString(), projectName }
}

async function runDevEnvironment(
  cloudStack: CloudProvider[],
  configFor: (p: CloudProvider) => CloudAdapterConfig
) {
  const results = await runAcrossProviders(
    cloudStack,
    (adapter: CloudAdapter, p: CloudProvider) => adapter.createRepository(configFor(p))
  )
  return results as Record<string, unknown>
}

async function runEvalHarness(projectId: string, riskTier: string) {
  await new Promise(r => setTimeout(r, 600))
  return {
    goldenDatasetLoaded: true,
    metricsConfigured: true,
    riskTier,
    thresholds: { accuracy: 0.85, latencyP95Ms: 200, driftThreshold: 0.3 },
    configuredAt: new Date().toISOString(),
  }
}

async function runCICD(
  cloudStack: CloudProvider[],
  configFor: (p: CloudProvider) => CloudAdapterConfig
) {
  const results = await runAcrossProviders(
    cloudStack,
    (adapter: CloudAdapter, p: CloudProvider) => adapter.setupCICD(configFor(p))
  )
  return results as Record<string, unknown>
}

async function runAdoptionKit(projectId: string, projectName: string) {
  await new Promise(r => setTimeout(r, 400))
  const baseUrl = process.env.AUTH_URL ?? 'http://localhost:3000'
  return {
    runbookUrl:      `${baseUrl}/projects/${projectId}/runbook`,
    trainingDeckUrl: `${baseUrl}/projects/${projectId}/training`,
    feedbackFormUrl: `${baseUrl}/projects/${projectId}/feedback`,
    generatedAt:     new Date().toISOString(),
    projectName,
  }
}

async function runMonitoring(
  cloudStack: CloudProvider[],
  configFor: (p: CloudProvider) => CloudAdapterConfig,
  monitoringStack: 'grafana' | 'datadog' | 'both'
) {
  const results = await runAcrossProviders(
    cloudStack,
    (adapter: CloudAdapter, p: CloudProvider) => adapter.wireMonitoring(configFor(p), monitoringStack)
  )

  // Ensure AI registry entry exists after monitoring is wired
  const config = configFor(cloudStack[0])
  await getOrCreateAiRegistryEntry(config.projectId)

  return results as Record<string, unknown>
}

// ─── Worker event handlers ────────────────────────────────────────────────────

worker.on('completed', job => {
  console.log(`[worker] Job ${job.id} (run ${job.data.runId}) completed`)
})

worker.on('failed', (job, err) => {
  console.error(`[worker] Job ${job?.id} failed:`, err.message)
})

worker.on('error', err => {
  console.error('[worker] Worker error:', err)
})

console.log('[worker] Pipeline worker started, listening for jobs...')
