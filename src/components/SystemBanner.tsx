const ENV_STYLES: Record<string, string> = {
  production: 'bg-red-600 text-white',
  staging: 'bg-yellow-500 text-black',
  development: 'bg-blue-600 text-white',
}

export default function SystemBanner() {
  const env = import.meta.env.VITE_APP_ENV ?? 'development'
  const version = import.meta.env.VITE_APP_VERSION ?? '1.0.0'

  if (env === 'production') return null

  return (
    <div className={`w-full text-center text-xs py-1 font-medium ${ENV_STYLES[env] ?? ENV_STYLES.development}`}>
      {env.toUpperCase()} — PulseWorks AI v{version}
    </div>
  )
}
