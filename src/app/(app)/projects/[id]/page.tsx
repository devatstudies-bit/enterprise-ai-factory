import { getProjectById } from '@/services/projectService'
import { notFound } from 'next/navigation'
import { auth } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import Link from 'next/link'
import { PipelineView } from '@/components/pipeline/PipelineView'
import { CloudProviderChips } from '@/components/pipeline/CloudSelector'
import { formatDate, formatRelativeTime } from '@/lib/utils'
import { TriggerPipelineButton } from '@/components/project/TriggerPipelineButton'

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [project, session] = await Promise.all([getProjectById(id), auth()])
  if (!project) notFound()

  const canTrigger = session?.user.role === 'APPROVER' || session?.user.role === 'ADMIN'
  const canApproveGate = canTrigger
  const allApproved = project.steps.length === 5 && project.steps.every(s => s.status === 'APPROVED')
  const latestRun   = project.pipelineRuns[0]

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Project details */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {[
          { label: 'Domain',          value: project.domain.replace('_', ' ') },
          { label: 'Priority',        value: project.priority },
          { label: 'Business Owner',  value: project.businessOwner },
          { label: 'Technical Owner', value: project.technicalOwner },
          { label: 'Cloud Stack',     value: <CloudProviderChips providers={project.cloudStack as string[]} /> },
          { label: 'Created',         value: formatDate(project.createdAt) },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-xl border border-gray-100 bg-white p-4">
            <p className="text-xs font-medium text-gray-400 mb-1">{label}</p>
            <div className="text-sm font-medium text-gray-900">{value}</div>
          </div>
        ))}
      </div>

      {/* Problem statement */}
      <Card>
        <CardHeader><CardTitle>Problem Statement</CardTitle></CardHeader>
        <CardContent>
          <p className="text-sm text-gray-700 leading-relaxed">{project.problemStatement}</p>
          {project.expectedOutcome && (
            <div className="mt-3 pt-3 border-t border-gray-100">
              <p className="text-xs font-medium text-gray-500 mb-1">Expected Outcome</p>
              <p className="text-sm text-gray-700 leading-relaxed">{project.expectedOutcome}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pipeline trigger */}
      {allApproved && !latestRun && canTrigger && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-5 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-blue-900">All 5 approvals complete</p>
            <p className="text-xs text-blue-700 mt-0.5">The automated pipeline (steps 6–14) is ready to run.</p>
          </div>
          <TriggerPipelineButton projectId={id} />
        </div>
      )}

      {/* Live pipeline view */}
      {latestRun && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Pipeline Run</CardTitle>
              <span className="text-xs text-gray-400">Started {formatRelativeTime(latestRun.triggeredAt)}</span>
            </div>
          </CardHeader>
          <CardContent>
            <PipelineView runId={latestRun.id} projectId={id} canApproveGate={canApproveGate ?? false} />
          </CardContent>
        </Card>
      )}

      {/* Quick links */}
      <div className="flex gap-2 flex-wrap">
        {['/intake','/value','/feasibility','/risk','/data','/governance'].map(tab => (
          <Link key={tab} href={`/projects/${id}${tab}`}>
            <Button variant="outline" size="sm" className="capitalize">
              {tab.replace('/', '')}
            </Button>
          </Link>
        ))}
      </div>
    </div>
  )
}
