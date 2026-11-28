import { AlertTriangle, CheckCircle, X, type LucideIcon } from 'lucide-react'
import { useState } from 'react'

interface EnvConfigItem {
  bg: string
  Icon: LucideIcon
  getMessage: (name: string, version: string) => string
}

const ENV_CONFIG: Record<string, EnvConfigItem> = {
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
    getMessage: (name, version) => `${name} v${version} — Development build. Mock data is active.`,
  },
}

export default function SystemBanner() {
  const [dismissed, setDismissed] = useState(false)

  const env     = import.meta.env.VITE_APP_ENV     ?? 'development'
  const version = import.meta.env.VITE_APP_VERSION ?? '1.0.0'
  const appName = import.meta.env.VITE_APP_NAME    ?? 'PulseWorks AI'

  if (env === 'production' || dismissed) return null

  const config  = ENV_CONFIG[env] ?? ENV_CONFIG.development
  const { bg, Icon, getMessage } = config
  const message = getMessage(appName, version)

  return (
    <div className={`w-full flex items-center justify-between px-4 py-1.5 ${bg} text-white`}>
      <div className="flex items-center gap-2 text-xs font-medium">
        <Icon className="w-3.5 h-3.5 shrink-0" />
        <span>{message}</span>
      </div>
      <button
        onClick={() => setDismissed(true)}
        className="opacity-80 hover:opacity-100 transition-opacity cursor-pointer"
        aria-label="Dismiss banner"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}
