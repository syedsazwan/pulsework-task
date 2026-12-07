import { BarChart2, CheckSquare, ChevronLeft, ChevronRight, LayoutDashboard, Radio, Settings, Shield, Sparkles, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useRealtime } from '@/context/RealtimeContext'
import { useSettings } from '@/context/SettingsContext'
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
}

export default function Sidebar({ activePage, onNavigate }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false)
  const { isAdmin } = useAuth()
  const { unreadCount, connectionStatus, onlineUsers } = useRealtime()
  const { workspaceName } = useSettings()
  const { tasks } = useTasks()

  const navItems: { label: string; icon: LucideIcon; page: PageId }[] = isAdmin
    ? [
        ...BASE_NAV_ITEMS.slice(0, 5),
        { label: 'Team', icon: Shield, page: 'team' },
        BASE_NAV_ITEMS[5],
      ]
    : BASE_NAV_ITEMS

  const doneCount = tasks.filter((t) => t.status === 'done').length
  const progressPct = tasks.length === 0 ? 0 : Math.round((doneCount / tasks.length) * 100)

  return (
    <aside
      className={cn(
        'relative bg-gray-50 border-r border-gray-200 flex flex-col py-4 shrink-0 transition-all duration-200',
        collapsed ? 'w-14' : 'w-56',
      )}
    >
      {/* Collapse toggle */}
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="absolute -right-3 top-6 w-6 h-6 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-500 hover:text-indigo-600 z-10 cursor-pointer"
      >
        {collapsed
          ? <ChevronRight className="w-3 h-3" />
          : <ChevronLeft  className="w-3 h-3" />}
      </button>

      <nav className="flex flex-col gap-1 px-2">
        {navItems.map(({ label, icon: Icon, page }) => (
          <button
            key={page}
            type="button"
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
            {!collapsed && (
              <>
                <span className="flex-1 truncate">{label}</span>
                {page === 'tasks' && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                    {tasks.length}
                  </span>
                )}
                {page === 'activity' && unreadCount > 0 && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                    {unreadCount}
                  </span>
                )}
              </>
            )}
          </button>
        ))}
      </nav>

      {/* Sprint progress & Workspace badge */}
      {!collapsed && (
        <div className="mt-auto flex flex-col gap-2 mx-2">
          <div className="px-3 py-2.5 rounded-lg bg-white border border-gray-200">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-medium text-gray-700">Sprint Progress</span>
              <span className="font-semibold text-indigo-600">{progressPct}%</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-1.5">
              <div
                className="bg-indigo-500 h-1.5 rounded-full transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-[11px] text-gray-400 mt-1.5">
              {doneCount} of {tasks.length} tasks done
            </p>
          </div>
          <div className="px-3 py-2 rounded-lg bg-indigo-50 border border-indigo-100">
            <p className="text-xs font-medium text-indigo-700 truncate">{workspaceName}</p>
            <p className="text-xs text-indigo-500 mt-0.5 flex items-center gap-1.5">
              <span
                className={cn(
                  'w-1.5 h-1.5 rounded-full',
                  connectionStatus === 'connected' ? 'bg-emerald-500' : 'bg-gray-400',
                )}
              />
              {connectionStatus === 'connected' ? `${onlineUsers.length} online` : isAdmin ? 'Admin Console' : 'Member Workspace'}
            </p>
          </div>
        </div>
      )}
    </aside>
  )
}
