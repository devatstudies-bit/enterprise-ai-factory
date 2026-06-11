import { NextRequest } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { getGovernanceItems, updateGovernanceItem, getOrCreateAiRegistryEntry } from '@/services/governanceService'

export async function GET(_req: NextRequest, ctx: RouteContext<'/api/governance/[id]'>) {
  const session = await auth()
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await ctx.params
  const [items, registry] = await Promise.all([
    getGovernanceItems(id),
    getOrCreateAiRegistryEntry(id).catch(() => null),
  ])

  return Response.json({ items, registry })
}

const UpdateItemSchema = z.object({
  itemId:   z.string(),
  status:   z.enum(['PENDING','IN_REVIEW','APPROVED','FAILED','NOT_APPLICABLE']),
  evidence: z.string().optional(),
  notes:    z.string().optional(),
})

export async function PATCH(req: NextRequest, ctx: RouteContext<'/api/governance/[id]'>) {
  const session = await auth()
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  if (session.user.role === 'VIEWER') return Response.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json()
  const parsed = UpdateItemSchema.safeParse(body)
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 422 })

  const item = await updateGovernanceItem(parsed.data.itemId, {
    status:     parsed.data.status,
    evidence:   parsed.data.evidence,
    notes:      parsed.data.notes,
    reviewedBy: session.user.name,
  })

  return Response.json(item)
}
