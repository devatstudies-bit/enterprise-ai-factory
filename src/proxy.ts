import NextAuth from 'next-auth'
import type { NextRequest } from 'next/server'
import authConfig from '@/lib/auth.config'

const { auth } = NextAuth(authConfig)

export function proxy(request: NextRequest) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return auth(request as any)
}

export const config = {
  matcher: ['/((?!api/auth|auth|_next/static|_next/image|favicon.ico).*)'],
}
