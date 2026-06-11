import { NextRequest } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { updateStepFormData, submitStepForReview } from '@/services/projectService'

const SaveDraftSchema = z.object({
  formData: z.record(z.string(), z.unknown()),
})

const SubmitSchema = z.object({
  action: z.enum(['submit']),
})

export async function PATCH(req: NextRequest, ctx: RouteContext<'/api/projects/[id]/steps/[step]'>) {
  const session = await auth()
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { id, step } = await ctx.params
  const stepNumber = Number(step)
  if (isNaN(stepNumber) || stepNumber < 1 || stepNumber > 5) {
    return Response.json({ error: 'Invalid step number' }, { status: 422 })
  }

  const body = await req.json()

  // Check if this is a submit-for-review action
  const submitParsed = SubmitSchema.safeParse(body)
  if (submitParsed.success) {
    await submitStepForReview(id, stepNumber)
    return Response.json({ success: true })
  }

  // Otherwise save draft
  const parsed = SaveDraftSchema.safeParse(body)
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 422 })

  await updateStepFormData(id, stepNumber, parsed.data.formData)
  return Response.json({ success: true })
}
