import { getProjectById } from '@/services/projectService'
import { auth } from '@/lib/auth'
import { notFound } from 'next/navigation'
import { PipelineView } from '@/components/pipeline/PipelineView'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { TriggerPipelineButton } from '@/components/project/TriggerPipelineButton'
import { formatDate } from '@/lib/utils'
import { CloudProviderChips } from '@/components/pipeline/CloudSelector'

export default async function PipelinePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [project, session] = await Promise.all([getProjectById(id), auth()])
  if (!project) notFound()

  const allApproved = project.steps.length === 5 && project.steps.every(s => s.status === 'APPROVED')
  const latestRun   = project.pipelineRuns[0]
  const canTrigger  = session?.user.role === 'APPROVER' || session?.user.role === 'ADMIN'

  return (
    <div className="space-y-5 max-w-3xl">
      {/* Cloud stack */}
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-gray-500">Running on:</span>
        <CloudProviderChips providers={project.cloudStack as string[]} />
      </div>

      {allApproved && !latestRun && canTrigger && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-5 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-blue-900">All 5 approvals complete — ready to launch</p>
            <p className="text-xs text-blue-700 mt-0.5">Trigger the automated pipeline to provision infrastructure and configure your AI environment.</p>
          </div>
          <TriggerPipelineButton projectId={id} />
        </div>
      )}

      {!allApproved && !latestRun && (
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-5">
          <p className="text-sm text-gray-600">Complete all 5 approval steps before the pipeline can be triggered.</p>
          <p className="text-xs text-gray-400 mt-1">{project.steps.filter(s => s.status === 'APPROVED').length}/5 steps approved</p>
        </div>
      )}

      {latestRun && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Active Pipeline Run</CardTitle>
              <div className="text-xs text-gray-400">
                Triggered {formatDate(latestRun.triggeredAt)} by {latestRun.triggeredBy}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <PipelineView runId={latestRun.id} projectId={id} canApproveGate={canTrigger ?? false} />
          </CardContent>
        </Card>
      )}

      {/* Run history if multiple runs */}
      {project.pipelineRuns.length > 1 && (
        <Card>
          <CardHeader><CardTitle>Run History</CardTitle></CardHeader>
          <CardContent>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-gray-500 border-b border-gray-100">
                  <th className="text-left pb-2">Run ID</th>
                  <th className="text-left pb-2">Status</th>
                  <th className="text-left pb-2">Triggered</th>
                </tr>
              </thead>
              <tbody>
                {project.pipelineRuns.map(run => (
                  <tr key={run.id} className="border-b border-gray-50">
                    <td className="py-2 font-mono text-xs text-gray-500">{run.id.slice(0,8)}…</td>
                    <td className="py-2 capitalize">{run.overallStatus.toLowerCase()}</td>
                    <td className="py-2 text-gray-500">{formatDate(run.triggeredAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
