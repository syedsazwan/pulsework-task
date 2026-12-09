import {
  BarChart2,
  CheckSquare,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  Settings,
  Shield,
  Sparkles,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useRealtime } from '@/context/RealtimeContext'
import { useTasks } from '@/context/TaskContext'
import { cn } from '@/lib/utils'

export type PageId = 'dashboard' | 'tasks' | 'activity' | 'analytics' | 'ai-chat' | 'team' | 'settings'

const BASE_NAV_ITEMS: { label: string; icon: LucideIcon; page: PageId }[] = [
  { label: 'Dashboard',       icon: LayoutDashboard, page: 'dashboard' },
  { label: 'Tasks',           icon: CheckSquare,     page: 'tasks'     },
  { label: 'Activity & Chat', icon: Radio,           page: 'activity'  },
  { label: 'Analytics',       icon: BarChart2,       page: 'analytics' },
  { label: 'AI Assistant',    icon: Sparkles,        page: 'ai-chat'   },
  { label: 'Settings',        icon: Settings,        page: 'settings'  },
]

interface SidebarProps {
  activePage: PageId
  onNavigate: (page: PageId) => void
  mobileOpen?: boolean
  onCloseMobile?: () => void
}

export default function Sidebar({
  activePage,
  onNavigate,
  mobileOpen = false,
  onCloseMobile,
}: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false)
  const { isAdmin } = useAuth()
  const { unreadCount } = useRealtime()
  const { tasks } = useTasks()

  const navItems: { label: string; icon: LucideIcon; page: PageId }[] = isAdmin
    ? [
        ...BASE_NAV_ITEMS.slice(0, 5),
        { label: 'Team', icon: Shield, page: 'team' },
        BASE_NAV_ITEMS[5],
      ]
    : BASE_NAV_ITEMS

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'bg-white dark:bg-slate-900 border-r border-gray-200 dark:border-slate-800 flex flex-col py-4 shrink-0 transition-all duration-200',
          'fixed inset-y-0 left-0 z-40 md:static md:translate-x-0',
          mobileOpen ? 'translate-x-0 w-60 shadow-xl' : '-translate-x-full md:translate-x-0',
          !mobileOpen && (collapsed ? 'md:w-16' : 'md:w-56'),
        )}
      >
        {/* Mobile drawer close header */}
        <div className="flex items-center justify-between px-3 pb-3 mb-2 border-b border-gray-100 dark:border-slate-800 md:hidden">
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-slate-400">
            Navigation
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main Navigation */}
        <nav className="flex flex-col gap-1 px-2.5 flex-1 overflow-y-auto">
          {navItems.map(({ label, icon: Icon, page }) => {
            const isActive = activePage === page
            return (
              <button
                key={page}
                type="button"
                onClick={() => onNavigate(page)}
                title={collapsed ? label : undefined}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors text-left w-full cursor-pointer',
                  collapsed && !mobileOpen && 'md:justify-center md:px-2',
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 font-medium dark:bg-indigo-950/70 dark:text-indigo-300'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {(!collapsed || mobileOpen) && (
                  <>
                    <span className="flex-1 truncate">{label}</span>
                    {page === 'tasks' && (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300">
                        {tasks.length}
                      </span>
                    )}
                    {page === 'activity' && unreadCount > 0 && (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                        {unreadCount}
                      </span>
                    )}
                  </>
                )}
              </button>
            )
          })}
        </nav>

        {/* Bottom-left Collapse / Expand Control */}
        <div className="mt-auto pt-3 px-2.5 border-t border-gray-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              if (mobileOpen && onCloseMobile) {
                onCloseMobile()
              } else {
                setCollapsed((c) => !c)
              }
            }}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-xs font-medium text-gray-500 hover:text-indigo-600 hover:bg-gray-100 dark:text-slate-400 dark:hover:text-indigo-300 dark:hover:bg-slate-800 transition-colors cursor-pointer',
              collapsed && !mobileOpen && 'md:justify-center md:px-2',
            )}
          >
            {collapsed && !mobileOpen ? (
              <PanelLeftOpen className="w-4 h-4 shrink-0" />
            ) : (
              <>
                <PanelLeftClose className="w-4 h-4 shrink-0" />
                <span>Collapse</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  )
}
