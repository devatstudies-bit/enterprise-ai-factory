'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  PlusCircle,
  Settings,
  ChevronRight,
  Factory,
  FlaskConical,
  ShieldCheck,
  LineChart,
} from 'lucide-react'

const NAV = [
  { href: '/',           label: 'Dashboard',   icon: LayoutDashboard },
  { href: '/projects/new', label: 'New Project', icon: PlusCircle },
]

const BOTTOM_NAV = [
  { href: '/settings', label: 'Settings', icon: Settings },
]

export function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="flex h-screen w-56 flex-col border-r border-gray-100 bg-white">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-4 py-5 border-b border-gray-100">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600">
          <Factory className="h-4 w-4 text-white" />
        </div>
        <span className="text-sm font-semibold text-gray-900">AI Factory</span>
      </div>

      {/* Main nav */}
      <nav className="flex-1 px-2 py-4 space-y-0.5 overflow-y-auto">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
              pathname === href
                ? 'bg-blue-50 text-blue-700 font-medium'
                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
            )}
          >
            <Icon className="h-4 w-4 flex-shrink-0" />
            {label}
          </Link>
        ))}

        <div className="pt-4 pb-1">
          <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-gray-400">Quick access</p>
        </div>

        {[
          { href: '/?status=IN_REVIEW',          label: 'Pending Review',   icon: ChevronRight, color: 'text-amber-600' },
          { href: '/?status=PIPELINE_RUNNING',    label: 'Running Pipelines', icon: FlaskConical, color: 'text-blue-600' },
          { href: '/?status=IN_PRODUCTION',       label: 'In Production',    icon: LineChart,    color: 'text-green-600' },
          { href: '/?status=IN_PRODUCTION#gov',   label: 'Governance',       icon: ShieldCheck,  color: 'text-purple-600' },
        ].map(({ href, label, icon: Icon, color }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors"
          >
            <Icon className={cn('h-4 w-4 flex-shrink-0', color)} />
            {label}
          </Link>
        ))}
      </nav>

      {/* Bottom nav */}
      <div className="border-t border-gray-100 px-2 py-3 space-y-0.5">
        {BOTTOM_NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors"
          >
            <Icon className="h-4 w-4 flex-shrink-0" />
            {label}
          </Link>
        ))}
      </div>
    </aside>
  )
}
