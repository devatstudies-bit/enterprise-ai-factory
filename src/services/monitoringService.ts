import { prisma } from '@/lib/db'

export interface LiveMetrics {
  predictionVolume: number
  latencyP95Ms: number
  dataDriftScore: number
  modelAccuracy: number
  monthlyCostUSD: number
  errorRate: number
  lastUpdated: string
}

export async function getLiveMetrics(projectId: string): Promise<LiveMetrics | null> {
  const registryEntry = await prisma.aiRegistryEntry.findUnique({ where: { projectId } })
  if (!registryEntry) return null

  // When Grafana/Datadog are configured, proxy their APIs here.
  // Returns mock telemetry until real endpoints are wired.
  const grafanaUrl = process.env.GRAFANA_URL
  const grafanaKey = process.env.GRAFANA_API_KEY

  if (grafanaUrl && grafanaKey) {
    try {
      const res = await fetch(
        `${grafanaUrl}/api/datasources/proxy/1/api/v1/query_range?query=model_accuracy{project="${projectId}"}`,
        { headers: { Authorization: `Bearer ${grafanaKey}` }, next: { revalidate: 30 } }
      )
      if (res.ok) {
        // Parse Prometheus response format
        return buildMetricsFromPrometheus(await res.json())
      }
    } catch {
      // Fall through to mock
    }
  }

  return mockMetrics()
}

function buildMetricsFromPrometheus(_data: unknown): LiveMetrics {
  // In production, extract values from the Prometheus response.
  return mockMetrics()
}

function mockMetrics(): LiveMetrics {
  const seed = Date.now() % 10000
  return {
    predictionVolume: 1200 + (seed % 400),
    latencyP95Ms:     42  + (seed % 30),
    dataDriftScore:   +(0.08 + (seed % 20) / 100).toFixed(2),
    modelAccuracy:    +(0.87 + (seed % 12) / 100).toFixed(2),
    monthlyCostUSD:   340 + (seed % 200),
    errorRate:        +(0.002 + (seed % 5) / 1000).toFixed(4),
    lastUpdated:      new Date().toISOString(),
  }
}

export async function getValueMetrics(projectId: string) {
  return prisma.valueMetric.findMany({
    where:   { projectId },
    orderBy: { measuredAt: 'desc' },
  })
}

export async function upsertValueMetric(
  projectId: string,
  data: {
    metricName: string
    baselineValue: number
    targetValue: number
    currentValue?: number
    unit: string
    period?: string
    source?: string
    notes?: string
  }
) {
  const existing = await prisma.valueMetric.findFirst({
    where: { projectId, metricName: data.metricName, period: data.period ?? null },
  })

  if (existing) {
    return prisma.valueMetric.update({
      where: { id: existing.id },
      data: { ...data, measuredAt: new Date() },
    })
  }

  return prisma.valueMetric.create({
    data: { ...data, projectId, measuredAt: new Date() },
  })
}
