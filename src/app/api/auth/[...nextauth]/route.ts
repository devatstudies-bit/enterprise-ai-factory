import type { NextRequest } from 'next/server'
import { handlers } from '@/lib/auth'

// next-auth v5 beta handler types predate the Next.js 16 Promise<params> signature.
// The cast is safe: handlers work correctly at runtime.
type RouteHandler = (
  req: NextRequest,
  ctx: { params: Promise<{ nextauth: string[] }> }
) => Promise<Response>

export const GET = handlers.GET as unknown as RouteHandler
export const POST = handlers.POST as unknown as RouteHandler
