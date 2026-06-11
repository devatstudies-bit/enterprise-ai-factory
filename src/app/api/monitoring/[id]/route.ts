import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { getLiveMetrics, getValueMetrics, upsertValueMetric } from '@/services/monitoringService'
import { z } from 'zod'

export async function GET(_req: NextRequest, ctx: RouteContext<'/api/monitoring/[id]'>) {
  const session = await auth()
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await ctx.params
  const [metrics, valueMetrics] = await Promise.all([
    getLiveMetrics(id),
    getValueMetrics(id),
  ])

  return Response.json({ metrics, valueMetrics })
}

const UpsertValueMetricSchema = z.object({
  metricName:    z.string().min(1),
  baselineValue: z.number(),
  targetValue:   z.number(),
  currentValue:  z.number().optional(),
  unit:          z.string().min(1),
  period:        z.string().optional(),
  source:        z.string().optional(),
  notes:         z.string().optional(),
})

export async function POST(req: NextRequest, ctx: RouteContext<'/api/monitoring/[id]'>) {
  const session = await auth()
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  if (session.user.role === 'VIEWER') return Response.json({ error: 'Forbidden' }, { status: 403 })

  const { id } = await ctx.params
  const body = await req.json()
  const parsed = UpsertValueMetricSchema.safeParse(body)
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 422 })

  const metric = await upsertValueMetric(id, parsed.data)
  return Response.json(metric, { status: 201 })
}
