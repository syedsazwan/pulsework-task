import { Bell, LogOut, Search, Settings, Zap } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { PageId } from '@/components/Sidebar'
import { useAuth } from '@/context/AuthContext'
import { useSettings } from '@/context/SettingsContext'
import { cn } from '@/lib/utils'

interface NavbarProps {
  onNavigate: (page: PageId) => void
}

export default function Navbar({ onNavigate }: NavbarProps) {
  const { user, isAdmin, logout } = useAuth()
  const { profile } = useSettings()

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

  return (
    <header className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-4 md:px-6 shrink-0 z-10">
      {/* Brand */}
      <button
        type="button"
        onClick={() => onNavigate('dashboard')}
        className="flex items-center gap-2 cursor-pointer"
      >
        <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center">
          <Zap className="w-4 h-4 text-white" fill="white" />
        </div>
        <span className="font-bold text-base text-gray-900 hidden sm:block">
          PulseWorks <span className="text-indigo-600">AI</span>
        </span>
      </button>

      {/* Search */}
      <div className="hidden md:flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 h-9 w-64 lg:w-80">
        <Search className="w-4 h-4 text-gray-400 shrink-0" />
        <input
          placeholder="Search tasks, docs, people…"
          className="bg-transparent text-sm text-gray-700 placeholder:text-gray-400 focus:outline-none w-full"
        />
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
        </Button>
        <Button variant="ghost" size="icon" onClick={() => onNavigate('settings')} aria-label="Settings">
          <Settings className="w-4 h-4" />
        </Button>

        <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-gray-200">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-white font-semibold text-xs cursor-pointer select-none"
          >
            {initials}
          </button>
          <div className="hidden md:flex flex-col leading-tight">
            <span className="text-xs font-semibold text-gray-800">{displayName}</span>
            <span
              className={cn(
                'text-[10px] font-semibold uppercase tracking-wider',
                isAdmin ? 'text-indigo-600' : 'text-gray-500',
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
          className="text-gray-500 hover:text-red-600 hover:bg-red-50"
        >
          <LogOut className="w-4 h-4" />
        </Button>
      </div>
    </header>
  )
}
