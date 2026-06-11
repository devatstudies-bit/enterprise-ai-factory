import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { triggerPipeline } from '@/services/pipelineService'

export async function POST(_req: NextRequest, ctx: RouteContext<'/api/projects/[id]/trigger'>) {
  const session = await auth()
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  if (session.user.role !== 'APPROVER' && session.user.role !== 'ADMIN') {
    return Response.json({ error: 'Only APPROVER or ADMIN can trigger the pipeline' }, { status: 403 })
  }

  const { id } = await ctx.params

  try {
    const run = await triggerPipeline(id, session.user.id)
    return Response.json({ success: true, runId: run.id }, { status: 201 })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return Response.json({ success: false, error: message }, { status: 400 })
  }
}
