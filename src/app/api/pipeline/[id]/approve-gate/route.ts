import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { approveGovernanceGate } from '@/services/pipelineService'

export async function POST(_req: NextRequest, ctx: RouteContext<'/api/pipeline/[id]/approve-gate'>) {
  const session = await auth()
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  if (session.user.role !== 'APPROVER' && session.user.role !== 'ADMIN') {
    return Response.json({ error: 'Only APPROVER or ADMIN can approve the governance gate' }, { status: 403 })
  }

  const { id } = await ctx.params

  try {
    await approveGovernanceGate(id, session.user.id)
    return Response.json({ success: true })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return Response.json({ success: false, error: message }, { status: 400 })
  }
}
