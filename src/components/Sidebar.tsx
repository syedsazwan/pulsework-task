import { BarChart2, CheckSquare, ChevronLeft, ChevronRight, LayoutDashboard, Settings, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'

export type PageId = 'dashboard' | 'tasks' | 'analytics' | 'settings'

const NAV_ITEMS: { label: string; icon: LucideIcon; page: PageId }[] = [
  { label: 'Dashboard', icon: LayoutDashboard, page: 'dashboard' },
  { label: 'Tasks',     icon: CheckSquare,     page: 'tasks'     },
  { label: 'Analytics', icon: BarChart2,       page: 'analytics' },
  { label: 'Settings',  icon: Settings,        page: 'settings'  },
]

interface SidebarProps {
  activePage: PageId
  onNavigate: (page: PageId) => void
}

export default function Sidebar({ activePage, onNavigate }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false)

  return (
    <aside
      className={cn(
        'relative bg-gray-50 border-r border-gray-200 flex flex-col py-4 shrink-0 transition-all duration-200',
        collapsed ? 'w-14' : 'w-56',
      )}
    >
      {/* Collapse toggle */}
      <button
        onClick={() => setCollapsed((c) => !c)}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="absolute -right-3 top-6 w-6 h-6 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-500 hover:text-indigo-600 z-10 cursor-pointer"
      >
        {collapsed
          ? <ChevronRight className="w-3 h-3" />
          : <ChevronLeft  className="w-3 h-3" />}
      </button>

      <nav className="flex flex-col gap-1 px-2">
        {NAV_ITEMS.map(({ label, icon: Icon, page }) => (
          <button
            key={page}
            onClick={() => onNavigate(page)}
            title={collapsed ? label : undefined}
            className={cn(
              'flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors text-left w-full cursor-pointer',
              activePage === page
                ? 'bg-indigo-100 text-indigo-700 font-medium'
                : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900',
            )}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {!collapsed && <span>{label}</span>}
          </button>
        ))}
      </nav>

      {/* Workspace badge */}
      {!collapsed && (
        <div className="mt-auto mx-2 px-3 py-2 rounded-lg bg-indigo-50 border border-indigo-100">
          <p className="text-xs font-medium text-indigo-700">Enterprise Workspace</p>
          <p className="text-xs text-indigo-500 mt-0.5">5 members · Free trial</p>
        </div>
      )}
    </aside>
  )
}
