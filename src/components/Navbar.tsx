import { Bell, CheckCheck, LogOut, Menu, Search, Settings, Zap } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import type { PageId } from '@/components/Sidebar'
import { useAuth } from '@/context/AuthContext'
import { useRealtime } from '@/context/RealtimeContext'
import { useSettings } from '@/context/SettingsContext'
import { cn } from '@/lib/utils'

interface NavbarProps {
  onNavigate: (page: PageId) => void
  searchQuery?: string
  onSearchChange?: (query: string) => void
  onToggleMobileMenu?: () => void
}

export default function Navbar({
  onNavigate,
  searchQuery = '',
  onSearchChange,
  onToggleMobileMenu,
}: NavbarProps) {
  const { user, isAdmin, logout } = useAuth()
  const { profile } = useSettings()
  const { connectionStatus, activities, unreadCount, markActivitiesRead } = useRealtime()

  const [notifOpen, setNotifOpen] = useState(false)
  const notifRef = useRef<HTMLDivElement | null>(null)

  const userId = user?.id ?? ''
  const displayName = user?.name || profile.name
  const displayRole = user?.role || profile.role
  const initials =
    displayName
      .trim()
      .split(/\s+/)
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'U'

  useEffect(() => {
    if (!notifOpen) return undefined
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false)
      }
    }
    window.addEventListener('mousedown', handleOutside)
    return () => window.removeEventListener('mousedown', handleOutside)
  }, [notifOpen])

  return (
    <header className="h-14 bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 flex items-center justify-between px-4 md:px-6 shrink-0 z-20">
      {/* Brand & Mobile Menu */}
      <div className="flex items-center gap-2">
        {onToggleMobileMenu && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleMobileMenu}
            aria-label="Toggle navigation"
            className="md:hidden h-8 w-8"
          >
            <Menu className="w-4 h-4" />
          </Button>
        )}
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="flex items-center gap-2 cursor-pointer"
        >
          <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center">
            <Zap className="w-4 h-4 text-white" fill="white" />
          </div>
          <span className="font-bold text-base text-gray-900 dark:text-slate-100 hidden sm:block">
            PulseWorks <span className="text-indigo-600 dark:text-indigo-400">AI</span>
          </span>
        </button>
      </div>

      {/* Search */}
      <div className="hidden md:flex items-center gap-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg px-3 h-9 w-64 lg:w-80">
        <Search className="w-4 h-4 text-gray-400 dark:text-slate-400 shrink-0" />
        <input
          value={searchQuery}
          onChange={(e) => {
            const val = e.target.value
            onSearchChange?.(val)
            if (val.trim()) onNavigate('tasks')
          }}
          placeholder="Search tasks by title or assignee…"
          aria-label="Search tasks"
          className="bg-transparent text-sm text-gray-700 dark:text-slate-200 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:outline-none w-full"
        />
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        {/* Live Socket status pill */}
        <button
          type="button"
          onClick={() => onNavigate('activity')}
          title={`Realtime: ${connectionStatus}`}
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 hover:bg-gray-200 dark:hover:bg-slate-700 cursor-pointer"
        >
          <span
            className={cn(
              'w-2 h-2 rounded-full',
              connectionStatus === 'connected'
                ? 'bg-emerald-500'
                : connectionStatus === 'connecting' || connectionStatus === 'reconnecting'
                  ? 'bg-amber-500 animate-pulse'
                  : 'bg-gray-400',
            )}
          />
          <span>{connectionStatus === 'connected' ? 'Live' : 'Offline'}</span>
        </button>

        {/* Notifications dropdown */}
        <div className="relative" ref={notifRef}>
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label="Notifications"
            onClick={() => setNotifOpen((v) => !v)}
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </Button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl shadow-xl z-50 overflow-hidden">
              <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-gray-100 dark:border-slate-800">
                <span className="text-xs font-semibold text-gray-800 dark:text-slate-100">Notifications</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void markActivitiesRead('all')}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 cursor-pointer"
                  >
                    <CheckCheck className="w-3 h-3" /> Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-64 overflow-y-auto divide-y divide-gray-100 dark:divide-slate-800">
                {activities.length === 0 ? (
                  <div className="py-6 text-center text-xs text-gray-400 dark:text-slate-500">No recent notifications.</div>
                ) : (
                  activities.slice(0, 6).map((item) => {
                    const isUnread = !Array.isArray(item.readBy) || !item.readBy.includes(userId)
                    return (
                      <div key={item.id} className={cn('px-3.5 py-2.5 text-xs', isUnread && 'bg-indigo-50/40 dark:bg-indigo-950/30')}>
                        <p className="font-semibold text-gray-800 dark:text-slate-100">{item.title}</p>
                        <p className="text-gray-500 dark:text-slate-400 line-clamp-2 mt-0.5">{item.description}</p>
                      </div>
                    )
                  })
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false)
                  onNavigate('activity')
                }}
                className="w-full py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-slate-800 border-t border-gray-100 dark:border-slate-800 cursor-pointer"
              >
                Open Live Activity & Chat &rarr;
              </button>
            </div>
          )}
        </div>

        <Button variant="ghost" size="icon" onClick={() => onNavigate('settings')} aria-label="Settings">
          <Settings className="w-4 h-4" />
        </Button>

        <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-gray-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-white font-semibold text-xs cursor-pointer select-none"
          >
            {initials}
          </button>
          <div className="hidden md:flex flex-col leading-tight">
            <span className="text-xs font-semibold text-gray-800 dark:text-slate-100">{displayName}</span>
            <span
              className={cn(
                'text-[10px] font-semibold uppercase tracking-wider',
                isAdmin ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-500 dark:text-slate-400',
              )}
            >
              {displayRole}
            </span>
          </div>
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => void logout()}
          title="Sign out"
          aria-label="Sign out"
          className="text-gray-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
        >
          <LogOut className="w-4 h-4" />
        </Button>
      </div>
    </header>
  )
}
