import { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { getProjectById } from '@/services/projectService'
import { prisma } from '@/lib/db'

export async function GET(_req: NextRequest, ctx: RouteContext<'/api/projects/[id]'>) {
  const session = await auth()
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await ctx.params
  const project = await getProjectById(id)
  if (!project) return Response.json({ error: 'Not found' }, { status: 404 })

  return Response.json(project)
}

export async function DELETE(_req: NextRequest, ctx: RouteContext<'/api/projects/[id]'>) {
  const session = await auth()
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  if (session.user.role !== 'ADMIN') return Response.json({ error: 'Forbidden' }, { status: 403 })

  const { id } = await ctx.params
  await prisma.project.delete({ where: { id } })
  return new Response(null, { status: 204 })
}
