import type { NextAuthConfig } from 'next-auth'

// Inline the enum so this file has zero imports from @/generated/prisma
// (which would pull Prisma into the Edge bundle).
type UserRole = 'VIEWER' | 'SUBMITTER' | 'APPROVER' | 'ADMIN'

// Edge-safe config: no Prisma, no Node.js-only APIs.
// Used by proxy.ts (Edge runtime) for JWT validation.
// The full auth.ts adds the Prisma adapter + Credentials provider.
const authConfig: NextAuthConfig = {
  session: { strategy: 'jwt' },
  pages: { signIn: '/auth/signin' },
  providers: [],
  callbacks: {
    authorized({ auth }) {
      return !!auth?.user
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.role = (user as { role?: UserRole }).role
      }
      return token
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string
        session.user.role = token.role as UserRole
      }
      return session
    },
  },
}

export default authConfig
