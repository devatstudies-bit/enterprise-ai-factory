import { auth } from '@/lib/auth'
import { signOut } from '@/lib/auth'
import { Bell, LogOut, User } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

const ROLE_COLORS: Record<string, string> = {
  ADMIN:    'bg-purple-50 text-purple-700 border-purple-200',
  APPROVER: 'bg-green-50 text-green-700 border-green-200',
  SUBMITTER:'bg-blue-50 text-blue-700 border-blue-200',
  VIEWER:   'bg-gray-100 text-gray-600 border-gray-200',
}

export async function TopBar({ title }: { title?: string }) {
  const session = await auth()

  return (
    <header className="flex h-14 items-center justify-between border-b border-gray-100 bg-white px-6">
      <h1 className="text-sm font-semibold text-gray-900">{title ?? 'AI Factory Dashboard'}</h1>

      <div className="flex items-center gap-3">
        <button className="relative rounded-full p-1.5 text-gray-500 hover:bg-gray-100">
          <Bell className="h-4 w-4" />
        </button>

        {session?.user && (
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-100">
                <User className="h-3.5 w-3.5 text-blue-700" />
              </div>
              <span className="text-sm text-gray-700">{session.user.name}</span>
            </div>

            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${ROLE_COLORS[session.user.role] ?? ''}`}>
              {session.user.role}
            </span>

            <form action={async () => { 'use server'; await signOut({ redirectTo: '/auth/signin' }) }}>
              <button type="submit" className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600">
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}
      </div>
    </header>
  )
}
