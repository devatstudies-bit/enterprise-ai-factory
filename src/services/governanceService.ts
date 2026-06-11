import { prisma } from '@/lib/db'
import type { GovernanceStatus, GovernanceCategory } from '@/generated/prisma'

export async function getGovernanceItems(projectId: string) {
  return prisma.governanceItem.findMany({
    where:   { projectId },
    orderBy: { category: 'asc' },
  })
}

export async function updateGovernanceItem(
  id: string,
  data: { status: GovernanceStatus; evidence?: string; notes?: string; reviewedBy: string }
) {
  return prisma.governanceItem.update({
    where: { id },
    data: {
      status:     data.status,
      evidence:   data.evidence,
      notes:      data.notes,
      reviewedBy: data.reviewedBy,
      reviewedAt: new Date(),
    },
  })
}

export async function getOrCreateAiRegistryEntry(projectId: string) {
  const existing = await prisma.aiRegistryEntry.findUnique({ where: { projectId } })
  if (existing) return existing

  const project = await prisma.project.findUniqueOrThrow({
    where:   { id: projectId },
    include: { steps: { where: { stepName: 'RISK_CLASSIFICATION' } } },
  })

  const riskStep = project.steps[0]
  const formData = riskStep?.formData as Record<string, unknown> | null
  const riskTier = (formData?.riskTier as string) ?? 'Tier3-Medium'

  const year = new Date().getFullYear()
  const seq  = await prisma.$transaction(async tx => {
    const row = await tx.registrySequence.upsert({
      where:  { id: 1 },
      update: { lastUsed: { increment: 1 } },
      create: { id: 1, lastUsed: 1 },
    })
    return row.lastUsed
  })

  const registryId = `AI-${year}-${String(seq).padStart(4, '0')}`

  return prisma.aiRegistryEntry.create({
    data: {
      projectId,
      registryId,
      riskTier,
      modelType: detectModelType(project.domain),
      aiPattern: detectAiPattern(project.domain),
      dataOwner: project.businessOwner,
    },
  })
}

export async function updateAiRegistryEntry(
  projectId: string,
  data: { modelType?: string; aiPattern?: string; dataOwner?: string; deployedAt?: Date }
) {
  return prisma.aiRegistryEntry.update({ where: { projectId }, data })
}

export async function isGovernanceComplete(projectId: string): Promise<boolean> {
  const items = await prisma.governanceItem.findMany({ where: { projectId } })
  return items.length > 0 && items.every(i => i.status === 'APPROVED' || i.status === 'NOT_APPLICABLE')
}

function detectModelType(domain: string): string {
  switch (domain) {
    case 'HEALTHCARE':       return 'classification'
    case 'FINANCE':          return 'forecasting'
    case 'OPERATIONS':
    case 'SUPPLY_CHAIN':     return 'forecasting'
    case 'CUSTOMER_SERVICE': return 'nlp'
    case 'HR':
    case 'MARKETING':        return 'recommendation'
    default:                 return 'general'
  }
}

function detectAiPattern(domain: string): string {
  switch (domain) {
    case 'HEALTHCARE':       return 'ml-classification'
    case 'FINANCE':          return 'ml-forecasting'
    case 'OPERATIONS':
    case 'SUPPLY_CHAIN':     return 'ml-forecasting'
    case 'CUSTOMER_SERVICE': return 'nlp-classification'
    case 'HR':
    case 'MARKETING':        return 'ml-recommendation'
    default:                 return 'ml-general'
  }
}
