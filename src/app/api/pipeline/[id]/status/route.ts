import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { getPipelineStatus } from '@/services/pipelineService'

export async function GET(_req: NextRequest, ctx: RouteContext<'/api/pipeline/[id]/status'>) {
  const session = await auth()
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await ctx.params
  const run = await getPipelineStatus(id)
  if (!run) return Response.json({ error: 'Not found' }, { status: 404 })

  return Response.json(run)
}
