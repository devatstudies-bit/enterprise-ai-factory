import { NextRequest } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { createProject, listProjects } from '@/services/projectService'

const CreateProjectSchema = z.object({
  name:             z.string().min(3).max(100),
  domain:           z.enum(['HEALTHCARE','FINANCE','OPERATIONS','HR','MARKETING','CUSTOMER_SERVICE','SUPPLY_CHAIN','OTHER']),
  priority:         z.enum(['CRITICAL','HIGH','MEDIUM','LOW']),
  businessOwner:    z.string().min(2),
  technicalOwner:   z.string().min(2),
  problemStatement: z.string().min(50),
  expectedOutcome:  z.string().min(20),
  cloudStack:       z.array(z.enum(['AWS','Azure','GCP'])).min(1),
})

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const status = searchParams.get('status') ?? undefined
  const take   = Number(searchParams.get('take') ?? 50)
  const skip   = Number(searchParams.get('skip') ?? 0)

  const result = await listProjects({ status, take, skip })
  return Response.json(result)
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  if (session.user.role === 'VIEWER') return Response.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json()
  const parsed = CreateProjectSchema.safeParse(body)
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 422 })

  const project = await createProject(parsed.data)
  return Response.json(project, { status: 201 })
}
