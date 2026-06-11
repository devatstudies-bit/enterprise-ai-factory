import { prisma } from '@/lib/db'
import type { ProjectDomain, Priority, Prisma } from '@/generated/prisma'
import type { IntakeFormData } from '@/types'

export interface CreateProjectInput {
  name: string
  domain: ProjectDomain
  priority: Priority
  businessOwner: string
  technicalOwner: string
  problemStatement: string
  expectedOutcome: string
  cloudStack: string[]
}

export async function createProject(input: CreateProjectInput) {
  return prisma.$transaction(async tx => {
    const project = await tx.project.create({
      data: {
        name:             input.name,
        domain:           input.domain,
        priority:         input.priority,
        businessOwner:    input.businessOwner,
        technicalOwner:   input.technicalOwner,
        problemStatement: input.problemStatement,
        expectedOutcome:  input.expectedOutcome,
        cloudStack:       input.cloudStack,
      },
    })

    const STEPS = [
      { stepNumber: 1, stepName: 'INTAKE' as const },
      { stepNumber: 2, stepName: 'VALUE_HYPOTHESIS' as const },
      { stepNumber: 3, stepName: 'FEASIBILITY' as const },
      { stepNumber: 4, stepName: 'RISK_CLASSIFICATION' as const },
      { stepNumber: 5, stepName: 'DATA_READINESS' as const },
    ]

    await tx.projectStep.createMany({
      data: STEPS.map(s => ({ ...s, projectId: project.id })),
    })

    return project
  })
}

export async function listProjects(options: { status?: string; take?: number; skip?: number } = {}) {
  const where: Prisma.ProjectWhereInput = options.status ? { status: options.status as never } : {}

  const [projects, total] = await Promise.all([
    prisma.project.findMany({
      where,
      include: {
        steps: { select: { status: true } },
        _count: { select: { pipelineRuns: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: options.take ?? 50,
      skip: options.skip ?? 0,
    }),
    prisma.project.count({ where }),
  ])

  return {
    projects: projects.map(p => ({
      ...p,
      stepsApproved: p.steps.filter(s => s.status === 'APPROVED').length,
    })),
    total,
  }
}

export async function getProjectById(id: string) {
  return prisma.project.findUnique({
    where: { id },
    include: {
      steps:          { orderBy: { stepNumber: 'asc' }, include: { approver: { select: { name: true, email: true } } } },
      pipelineRuns:   { orderBy: { triggeredAt: 'desc' }, take: 1, include: { steps: { orderBy: { stepNumber: 'asc' } } } },
      governanceItems: { orderBy: { category: 'asc' } },
      aiRegistryEntry: true,
      valueMetrics:    true,
    },
  })
}

export async function updateStepFormData(
  projectId: string,
  stepNumber: number,
  formData: Record<string, unknown>,
) {
  return prisma.projectStep.updateMany({
    where: { projectId, stepNumber },
    data: { formData: formData as Prisma.InputJsonValue, submittedAt: new Date() },
  })
}

export async function approveStep(
  projectId: string,
  stepNumber: number,
  approverId: string,
  formData: Record<string, unknown>,
  notes?: string,
) {
  return prisma.$transaction(async tx => {
    await tx.projectStep.updateMany({
      where: { projectId, stepNumber },
      data: {
        status:     'APPROVED',
        approverId,
        approvedAt: new Date(),
        formData:   formData as Prisma.InputJsonValue,
        notes,
      },
    })

    const allSteps = await tx.projectStep.findMany({ where: { projectId } })
    const allApproved = allSteps.length === 5 && allSteps.every(s => s.status === 'APPROVED')

    if (allApproved) {
      await tx.project.update({ where: { id: projectId }, data: { status: 'APPROVED' } })
      await bootstrapGovernanceChecklist(tx, projectId)
    } else {
      const anyInReview = allSteps.some(s => s.status === 'IN_REVIEW' || s.status === 'APPROVED')
      if (anyInReview) {
        await tx.project.update({ where: { id: projectId }, data: { status: 'IN_REVIEW' } })
      }
    }

    return { allApproved }
  })
}

export async function rejectStep(
  projectId: string,
  stepNumber: number,
  approverId: string,
  notes: string,
) {
  return prisma.projectStep.updateMany({
    where: { projectId, stepNumber },
    data: { status: 'REJECTED', approverId, approvedAt: new Date(), notes },
  })
}

export async function submitStepForReview(projectId: string, stepNumber: number) {
  return prisma.projectStep.updateMany({
    where: { projectId, stepNumber },
    data: { status: 'IN_REVIEW', submittedAt: new Date() },
  })
}

async function bootstrapGovernanceChecklist(tx: Prisma.TransactionClient, projectId: string) {
  const existing = await tx.governanceItem.count({ where: { projectId } })
  if (existing > 0) return

  const checks = [
    { checkName: 'AI registry entry created',       category: 'REGISTRY'   as const },
    { checkName: 'Risk classification approved',     category: 'RISK'       as const },
    { checkName: 'Data privacy review completed',    category: 'PRIVACY'    as const },
    { checkName: 'Security review — IAM policy scan', category: 'SECURITY' as const },
    { checkName: 'Model card completed',             category: 'MODEL_CARD' as const },
    { checkName: 'Production release gate approved', category: 'RELEASE'    as const },
  ]

  await tx.governanceItem.createMany({
    data: checks.map(c => ({ ...c, projectId })),
  })
}
