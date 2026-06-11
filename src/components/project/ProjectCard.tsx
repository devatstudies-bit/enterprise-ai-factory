import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { formatRelativeTime } from '@/lib/utils'
import { CloudProviderChips } from '@/components/pipeline/CloudSelector'
import type { ProjectSummary } from '@/types'

const STATUS_BADGE: Record<string, { label: string; variant: 'default' | 'warning' | 'success' | 'secondary' | 'destructive' }> = {
  INTAKE:           { label: 'Intake',         variant: 'secondary' },
  IN_REVIEW:        { label: 'In Review',       variant: 'warning'   },
  APPROVED:         { label: 'Approved',        variant: 'default'   },
  PIPELINE_RUNNING: { label: 'Pipeline Running', variant: 'default'  },
  IN_PRODUCTION:    { label: 'In Production',   variant: 'success'   },
  RETIRED:          { label: 'Retired',         variant: 'secondary' },
}

const PRIORITY_COLORS: Record<string, string> = {
  CRITICAL: 'bg-red-100 text-red-700',
  HIGH:     'bg-orange-100 text-orange-700',
  MEDIUM:   'bg-yellow-100 text-yellow-700',
  LOW:      'bg-gray-100 text-gray-600',
}

export function ProjectCard({ project }: { project: ProjectSummary }) {
  const badgeMeta = STATUS_BADGE[project.status] ?? { label: project.status, variant: 'secondary' as const }
  const progressPct = (project.stepsApproved / 5) * 100

  return (
    <Link href={`/projects/${project.id}`}>
      <Card className="hover:shadow-md transition-shadow cursor-pointer">
        <CardContent className="pt-5">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-gray-900 truncate">{project.name}</h3>
              <p className="text-xs text-gray-500 mt-0.5">{project.businessOwner}</p>
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <span className={`text-[10px] font-semibold rounded px-1.5 py-0.5 ${PRIORITY_COLORS[project.priority] ?? ''}`}>
                {project.priority}
              </span>
              <Badge variant={badgeMeta.variant}>{badgeMeta.label}</Badge>
            </div>
          </div>

          <div className="mb-3">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] text-gray-400 font-medium">Approvals</span>
              <span className="text-[10px] font-semibold text-gray-700">{project.stepsApproved}/5</span>
            </div>
            <Progress value={progressPct} />
          </div>

          <div className="flex items-center justify-between">
            <CloudProviderChips providers={project.cloudStack} />
            <span className="text-[10px] text-gray-400">{formatRelativeTime(project.updatedAt)}</span>
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}
