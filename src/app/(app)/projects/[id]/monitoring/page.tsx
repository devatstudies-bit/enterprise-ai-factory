import { getProjectById } from '@/services/projectService'
import { getLiveMetrics, getValueMetrics } from '@/services/monitoringService'
import { notFound } from 'next/navigation'
import { MetricsGrid } from '@/components/monitoring/MetricsGrid'
import { DriftAlerts } from '@/components/monitoring/DriftAlerts'
import { CostPanel } from '@/components/monitoring/CostPanel'
import { AiRegistryCard } from '@/components/governance/AiRegistryCard'
import { prisma } from '@/lib/db'

export default async function MonitoringPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [project, metrics, valueMetrics, registry] = await Promise.all([
    getProjectById(id),
    getLiveMetrics(id),
    getValueMetrics(id),
    prisma.aiRegistryEntry.findUnique({ where: { projectId: id } }),
  ])
  if (!project) notFound()

  const inProduction = project.status === 'IN_PRODUCTION'

  return (
    <div className="space-y-6 max-w-4xl">
      {!inProduction && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Monitoring activates after the project reaches <strong>In Production</strong> status. Showing preview data.
        </div>
      )}

      <MetricsGrid projectId={id} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <DriftAlerts metrics={metrics} />
        {registry && <AiRegistryCard entry={{ ...registry, createdAt: registry.createdAt.toISOString(), deployedAt: registry.deployedAt?.toISOString() ?? null }} />}
      </div>

      <CostPanel projectId={id} valueMetrics={valueMetrics.map(m => ({ ...m, currentValue: m.currentValue ?? null, period: m.period ?? null }))} />

      {/* External dashboard links */}
      {registry && (
        <div className="rounded-xl border border-gray-100 bg-white p-5">
          <p className="text-sm font-semibold text-gray-900 mb-3">External Dashboards</p>
          <div className="flex gap-3 flex-wrap">
            {process.env.GRAFANA_URL && (
              <a href={`${process.env.GRAFANA_URL}/d/ai-factory-${id.slice(0,8)}`} target="_blank" rel="noreferrer"
                className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors flex items-center gap-2">
                Grafana Dashboard ↗
              </a>
            )}
          </div>
          {!process.env.GRAFANA_URL && (
            <p className="text-xs text-gray-400">Configure GRAFANA_URL and DATADOG_API_KEY in .env.local to link external dashboards.</p>
          )}
        </div>
      )}
    </div>
  )
}
