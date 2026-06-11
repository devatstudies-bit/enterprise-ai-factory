import { NextRequest } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { approveStep, rejectStep } from '@/services/projectService'

const ApproveSchema = z.object({
  stepNumber: z.number().int().min(1).max(5),
  action:     z.enum(['approve', 'reject']),
  formData:   z.record(z.string(), z.unknown()).optional().default({}),
  notes:      z.string().optional(),
})

export async function POST(req: NextRequest, ctx: RouteContext<'/api/projects/[id]/approve'>) {
  const session = await auth()
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  if (session.user.role !== 'APPROVER' && session.user.role !== 'ADMIN') {
    return Response.json({ error: 'Only APPROVER or ADMIN can approve steps' }, { status: 403 })
  }

  const { id } = await ctx.params
  const body = await req.json()
  const parsed = ApproveSchema.safeParse(body)
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 422 })

  const { stepNumber, action, formData, notes } = parsed.data

  if (action === 'reject') {
    if (!notes?.trim()) {
      return Response.json({ error: 'Notes are required when rejecting a step' }, { status: 422 })
    }
    await rejectStep(id, stepNumber, session.user.id, notes)
    return Response.json({ success: true, action: 'rejected' })
  }

  const result = await approveStep(id, stepNumber, session.user.id, formData, notes)
  return Response.json({ success: true, action: 'approved', allApproved: result.allApproved })
}
