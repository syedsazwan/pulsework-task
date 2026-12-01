import { AlertTriangle, CheckCircle, Info, WifiOff, Wrench, X, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'

interface BannerConfigItem {
  bg: string
  Icon: LucideIcon
  getMessage: (name: string, version: string) => string
}

const STATUS_CONFIG: Record<string, BannerConfigItem | undefined> = {
  maintenance: {
    bg: 'bg-amber-500',
    Icon: Wrench,
    getMessage: (_name, version) => `Scheduled maintenance in progress — some features may be unavailable. v${version}`,
  },
  unavailable: {
    bg: 'bg-red-600',
    Icon: WifiOff,
    getMessage: (_name, version) => `Service disruption detected — our team is investigating. v${version}`,
  },
}

const ENV_CONFIG: Record<string, BannerConfigItem> = {
  production: {
    bg: 'bg-red-600',
    Icon: AlertTriangle,
    getMessage: () => 'PRODUCTION — Changes are live. Proceed with caution.',
  },
  staging: {
    bg: 'bg-amber-500',
    Icon: AlertTriangle,
    getMessage: () => 'STAGING — This environment mirrors production data.',
  },
  development: {
    bg: 'bg-indigo-600',
    Icon: CheckCircle,
    getMessage: (name, version) => `${name} v${version} — Development build. Mock/API data is active.`,
  },
}

export default function SystemBanner() {
  const [dismissed, setDismissed] = useState(false)

  const env     = import.meta.env.VITE_APP_ENV      ?? 'development'
  const status  = import.meta.env.VITE_SYSTEM_STATUS ?? 'online'
  const version = import.meta.env.VITE_APP_VERSION  ?? '1.0.0'
  const appName = import.meta.env.VITE_APP_NAME     ?? 'PulseWorks AI'

  useEffect(() => {
    if (env === 'production' && status === 'online') {
      setDismissed(true)
    }
  }, [env, status])

  if (dismissed) return null

  const config = STATUS_CONFIG[status] ?? ENV_CONFIG[env] ?? { ...ENV_CONFIG.development, Icon: Info }
  const { bg, Icon, getMessage } = config
  const message = getMessage(appName, version)

  return (
    <div
      role="status"
      aria-live="polite"
      className={`w-full flex items-center justify-between px-4 py-1.5 ${bg} text-white`}
    >
      <div className="flex items-center gap-2 text-xs font-medium">
        <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="opacity-80 hover:opacity-100 transition-opacity cursor-pointer"
        aria-label="Dismiss banner"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}
