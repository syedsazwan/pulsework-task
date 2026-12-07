import { AlertTriangle, Bell, CheckSquare, MessageSquare, Users, X, type LucideIcon } from 'lucide-react'
import type { PageId } from '@/components/Sidebar'
import { useRealtime } from '@/context/RealtimeContext'
import { cn } from '@/lib/utils'

const CATEGORY_META: Record<string, { icon: LucideIcon; bg: string }> = {
  task:  { icon: CheckSquare,   bg: 'bg-indigo-50 text-indigo-600 border-indigo-200' },
  team:  { icon: Users,         bg: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
  chat:  { icon: MessageSquare, bg: 'bg-blue-50 text-blue-600 border-blue-200' },
  alert: { icon: AlertTriangle, bg: 'bg-amber-50 text-amber-600 border-amber-200' },
}

export default function NotificationToast({ onNavigate }: { onNavigate: (page: PageId) => void }) {
  const { toasts, dismissToast } = useRealtime()

  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-3 w-full max-w-sm pointer-events-none px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const meta = CATEGORY_META[toast.category] ?? {
          icon: Bell,
          bg: 'bg-gray-100 text-gray-600 border-gray-200',
        }
        const Icon = meta.icon
        const tid = toast.toastId ?? ''

        return (
          <div
            key={tid}
            className={cn(
              'pointer-events-auto bg-white/95 backdrop-blur-md border rounded-xl shadow-xl p-4 flex items-start gap-3 transition-all',
              toast.severity === 'warning' ? 'border-amber-200' : 'border-gray-200',
            )}
          >
            <div className={cn('w-9 h-9 rounded-lg border flex items-center justify-center shrink-0', meta.bg)}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-gray-900 leading-snug">{toast.title}</p>
                <button
                  type="button"
                  onClick={() => dismissToast(tid)}
                  aria-label="Dismiss notification"
                  className="text-gray-400 hover:text-gray-700 p-0.5 rounded cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-xs text-gray-600 line-clamp-2 mt-1 leading-relaxed">{toast.message}</p>
              <button
                type="button"
                onClick={() => {
                  dismissToast(tid)
                  onNavigate('activity')
                }}
                className="mt-2 text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                Open Live Feed &rarr;
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
