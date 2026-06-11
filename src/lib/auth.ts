import 'server-only'
import NextAuth from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import { PrismaAdapter } from '@auth/prisma-adapter'
import { prisma } from '@/lib/db'
import authConfig from '@/lib/auth.config'
import type { UserRole } from '@/generated/prisma'

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  providers: [
    Credentials({
      name: 'credentials',
      credentials: {
        email:    { label: 'Email',    type: 'email'    },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const email = credentials?.email as string
        if (!email) return null

        let user = await prisma.user.findUnique({ where: { email } })

        if (!user) {
          const role: UserRole = email.startsWith('admin@')
            ? 'ADMIN'
            : email.startsWith('approver@')
              ? 'APPROVER'
              : email.startsWith('submitter@')
                ? 'SUBMITTER'
                : 'VIEWER'

          user = await prisma.user.create({
            data: { email, name: email.split('@')[0], role },
          })
        }

        return { id: user.id, email: user.email, name: user.name, role: user.role }
      },
    }),
  ],
})

declare module 'next-auth' {
  interface Session {
    user: {
      id:     string
      email:  string
      name:   string
      image?: string
      role:   UserRole
    }
  }
}
