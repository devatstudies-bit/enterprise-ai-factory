import { getProjectById } from '@/services/projectService'
import { notFound } from 'next/navigation'
import { TopBar } from '@/components/layout/TopBar'
import { StepStepper } from '@/components/project/StepStepper'
import { Badge } from '@/components/ui/badge'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import type { StepStatus } from '@/types'

const TAB_LINKS = [
  { href: '',           label: 'Overview'    },
  { href: '/intake',    label: 'Intake'      },
  { href: '/value',     label: 'Value'       },
  { href: '/feasibility', label: 'Feasibility' },
  { href: '/risk',      label: 'Risk'        },
  { href: '/data',      label: 'Data'        },
  { href: '/pipeline',  label: 'Pipeline'    },
  { href: '/monitoring', label: 'Monitoring' },
  { href: '/governance', label: 'Governance' },
]

const STATUS_LABELS: Record<string, { label: string; variant: 'default' | 'warning' | 'success' | 'secondary' }> = {
  INTAKE:           { label: 'Intake',          variant: 'secondary' },
  IN_REVIEW:        { label: 'In Review',        variant: 'warning'   },
  APPROVED:         { label: 'Approved',         variant: 'default'   },
  PIPELINE_RUNNING: { label: 'Pipeline Running', variant: 'default'   },
  IN_PRODUCTION:    { label: 'In Production',    variant: 'success'   },
  RETIRED:          { label: 'Retired',          variant: 'secondary' },
}

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const project = await getProjectById(id)
  if (!project) notFound()

  const badgeMeta = STATUS_LABELS[project.status] ?? { label: project.status, variant: 'secondary' as const }
  const steps = project.steps.map(s => ({ stepNumber: s.stepNumber, status: s.status as StepStatus }))

  return (
    <div className="flex flex-col h-screen">
      <TopBar title={project.name} />

      {/* Project header */}
      <div className="border-b border-gray-100 bg-white px-6 pt-4 pb-0">
        <div className="flex items-start gap-3 mb-4">
          <Link href="/" className="mt-0.5 text-gray-400 hover:text-gray-600">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h2 className="text-base font-semibold text-gray-900 truncate">{project.name}</h2>
              <Badge variant={badgeMeta.variant}>{badgeMeta.label}</Badge>
            </div>
            <p className="text-xs text-gray-500">{project.domain.replace('_',' ')} · {project.businessOwner}</p>
          </div>
        </div>

        {/* 5-step stepper */}
        <div className="mb-4">
          <StepStepper steps={steps} />
        </div>

        {/* Tab nav */}
        <nav className="flex gap-0 overflow-x-auto" aria-label="Project tabs">
          {TAB_LINKS.map(({ href, label }) => {
            const fullHref = `/projects/${id}${href}`
            return (
              <Link
                key={href}
                href={fullHref}
                className="flex-shrink-0 px-4 py-2.5 text-sm font-medium text-gray-500 border-b-2 border-transparent hover:text-gray-900 hover:border-gray-300 transition-colors"
              >
                {label}
              </Link>
            )
          })}
        </nav>
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto p-6">
        {children}
      </div>
    </div>
  )
}
