import { TopBar } from '@/components/layout/TopBar'
import { listProjects } from '@/services/projectService'
import { ProjectCard } from '@/components/project/ProjectCard'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { PlusCircle, TrendingUp, Activity, ShieldCheck, FlaskConical } from 'lucide-react'
import type { ProjectSummary } from '@/types'

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams
  const { projects, total } = await listProjects({ status, take: 50 })

  const stats = {
    total:          projects.length,
    inReview:       projects.filter(p => p.status === 'IN_REVIEW').length,
    pipelineRunning: projects.filter(p => p.status === 'PIPELINE_RUNNING').length,
    inProduction:   projects.filter(p => p.status === 'IN_PRODUCTION').length,
  }

  return (
    <div>
      <TopBar title="AI Factory Dashboard" />

      <div className="p-6 space-y-6">
        {/* Stats row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Projects',    value: total,                      icon: Activity,    color: 'text-gray-600 bg-gray-100' },
            { label: 'Pending Review',    value: stats.inReview,             icon: ShieldCheck, color: 'text-amber-600 bg-amber-50' },
            { label: 'Pipelines Running', value: stats.pipelineRunning,      icon: FlaskConical, color: 'text-blue-600 bg-blue-50' },
            { label: 'In Production',     value: stats.inProduction,         icon: TrendingUp,  color: 'text-green-600 bg-green-50' },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm flex items-center gap-4">
              <div className={`rounded-full p-2.5 ${color.split(' ')[1]}`}>
                <Icon className={`h-5 w-5 ${color.split(' ')[0]}`} />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{value}</p>
                <p className="text-xs text-gray-500">{label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Toolbar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-gray-900">
              Projects{status ? ` — ${status.replace('_', ' ')}` : ''}
            </h2>
            <span className="text-xs text-gray-400">({total})</span>
          </div>
          <Link href="/projects/new">
            <Button size="sm">
              <PlusCircle className="h-4 w-4 mr-1.5" />
              New Project
            </Button>
          </Link>
        </div>

        {/* Filter chips */}
        <div className="flex gap-1.5 flex-wrap -mt-3">
          {[
            { label: 'All',             href: '/'                               },
            { label: 'In Review',       href: '/?status=IN_REVIEW'              },
            { label: 'Pipeline Running', href: '/?status=PIPELINE_RUNNING'      },
            { label: 'In Production',   href: '/?status=IN_PRODUCTION'          },
            { label: 'Retired',         href: '/?status=RETIRED'                },
          ].map(({ label, href }) => (
            <Link
              key={href}
              href={href}
              className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                (!status && href === '/') || (status && href.includes(status))
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
              }`}
            >
              {label}
            </Link>
          ))}
        </div>

        {/* Project grid */}
        {projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <FlaskConical className="h-10 w-10 text-gray-300 mb-3" />
            <p className="text-sm font-medium text-gray-500">No projects found</p>
            <p className="text-xs text-gray-400 mt-1 mb-4">Create your first AI project to get started.</p>
            <Link href="/projects/new">
              <Button size="sm"><PlusCircle className="h-4 w-4 mr-1.5" />New Project</Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map(p => <ProjectCard key={p.id} project={p as unknown as ProjectSummary} />)}
          </div>
        )}
      </div>
    </div>
  )
}
