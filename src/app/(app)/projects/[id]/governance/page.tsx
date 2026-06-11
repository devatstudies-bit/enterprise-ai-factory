import { getGovernanceItems, getOrCreateAiRegistryEntry } from '@/services/governanceService'
import { getProjectById } from '@/services/projectService'
import { auth } from '@/lib/auth'
import { notFound } from 'next/navigation'
import { GovernanceChecklist } from '@/components/governance/GovernanceChecklist'
import { AiRegistryCard } from '@/components/governance/AiRegistryCard'

export default async function GovernancePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [project, session] = await Promise.all([getProjectById(id), auth()])
  if (!project) notFound()

  const [items, registry] = await Promise.all([
    getGovernanceItems(id),
    getOrCreateAiRegistryEntry(id).catch(() => null),
  ])

  const canUpdate = session?.user.role === 'APPROVER' || session?.user.role === 'ADMIN'

  return (
    <div className="space-y-6 max-w-3xl">
      {registry && (
        <AiRegistryCard
          entry={{
            ...registry,
            createdAt: registry.createdAt.toISOString(),
            deployedAt: registry.deployedAt?.toISOString() ?? null,
          }}
        />
      )}

      {items.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-gray-50 px-5 py-8 text-center">
          <p className="text-sm text-gray-500">Governance checklist will be bootstrapped automatically once all 5 approval steps are complete.</p>
        </div>
      ) : (
        <GovernanceChecklist
          projectId={id}
          items={items.map(i => ({
            ...i,
            evidence:   i.evidence   ?? undefined,
            notes:      i.notes      ?? undefined,
            reviewedBy: i.reviewedBy ?? undefined,
            reviewedAt: i.reviewedAt?.toISOString() ?? undefined,
          }))}
          canUpdate={canUpdate ?? false}
        />
      )}
    </div>
  )
}
