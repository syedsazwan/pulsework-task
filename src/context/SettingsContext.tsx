import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useAuth } from '@/context/AuthContext'

export interface UserProfile {
  name: string
  email: string
  role: string
}

export interface NotificationSettings {
  emailAlerts: boolean
  taskReminders: boolean
  weeklyDigest: boolean
  slackIntegration: boolean
}

export type ThemeMode = 'light' | 'dark'

interface SettingsContextValue {
  profile: UserProfile
  setProfile: (profile: UserProfile) => void
  theme: ThemeMode
  setTheme: (theme: ThemeMode) => void
  notifications: NotificationSettings
  toggleNotification: (key: keyof NotificationSettings) => void
  apiKey: string
  regenerateApiKey: () => void
  workspaceName: string
  setWorkspaceName: (name: string) => void
  apiEndpoint: string
  setApiEndpoint: (url: string) => void
  resetWorkspace: () => void
}

const DEFAULTS = {
  profile: { name: 'John Doe', email: 'admin@pulseworks.ai', role: 'member' },
  theme: 'light' as ThemeMode,
  notifications: {
    emailAlerts: true,
    taskReminders: true,
    weeklyDigest: false,
    slackIntegration: false,
  },
  apiKey: 'pw_demo_placeholder_0000000000000000',
  workspaceName: 'PulseWorks AI',
  apiEndpoint: '',
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

function getInitialTheme(): ThemeMode {
  try {
    return localStorage.getItem('pulseworks_theme') === 'dark' ? 'dark' : 'light'
  } catch {
    return DEFAULTS.theme
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const { user, updateProfile } = useAuth()
  const [profile, setProfile]             = useState<UserProfile>(DEFAULTS.profile)
  const [theme, setThemeState]            = useState<ThemeMode>(getInitialTheme)
  const [notifications, setNotifications] = useState<NotificationSettings>(DEFAULTS.notifications)
  const [apiKey, setApiKey]               = useState<string>(DEFAULTS.apiKey)
  const [workspaceName, setWorkspaceNameState] = useState<string>(DEFAULTS.workspaceName)
  const [apiEndpoint, setApiEndpoint]     = useState<string>(DEFAULTS.apiEndpoint)

  useEffect(() => {
    if (!user) return
    setProfile({
      name: user.name || DEFAULTS.profile.name,
      email: user.email || DEFAULTS.profile.email,
      role: user.role || DEFAULTS.profile.role,
    })
    if (user.workspaceName) setWorkspaceNameState(user.workspaceName)
    if (user.theme === 'light' || user.theme === 'dark') setThemeState(user.theme)
    if (user.notifications) {
      setNotifications({ ...DEFAULTS.notifications, ...user.notifications })
    }
  }, [user])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    try {
      localStorage.setItem('pulseworks_theme', theme)
    } catch {
      // Ignore storage quota errors
    }
  }, [theme])

  function setTheme(nextTheme: ThemeMode) {
    setThemeState(nextTheme)
    if (user) {
      void updateProfile({ theme: nextTheme }).catch(() => {
        // Keep local theme if backend request fails
      })
    }
  }

  function setWorkspaceName(name: string) {
    setWorkspaceNameState(name)
  }

  function toggleNotification(key: keyof NotificationSettings) {
    setNotifications((prev) => {
      const next = { ...prev, [key]: !prev[key] }
      if (user) {
        void updateProfile({ notifications: next }).catch(() => {
          // Keep local preference if backend request fails
        })
      }
      return next
    })
  }

  function regenerateApiKey() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
    const rand = Array.from({ length: 32 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
    setApiKey(`pw_demo_${rand}`)
  }

  function resetWorkspace() {
    setWorkspaceNameState(DEFAULTS.workspaceName)
    setApiEndpoint(DEFAULTS.apiEndpoint)
    setNotifications(DEFAULTS.notifications)
    setThemeState(DEFAULTS.theme)
    setProfile(
      user
        ? { name: user.name, email: user.email, role: user.role }
        : DEFAULTS.profile,
    )
    if (user) {
      void updateProfile({
        workspaceName: DEFAULTS.workspaceName,
        theme: DEFAULTS.theme,
        notifications: DEFAULTS.notifications,
      }).catch(() => {
        // Ignore if offline
      })
    }
  }

  return (
    <SettingsContext.Provider
      value={{
        profile,
        setProfile,
        theme,
        setTheme,
        notifications,
        toggleNotification,
        apiKey,
        regenerateApiKey,
        workspaceName,
        setWorkspaceName,
        apiEndpoint,
        setApiEndpoint,
        resetWorkspace,
      }}
    >
      {children}
    </SettingsContext.Provider>
  )
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext)
  if (!ctx) {
    throw new Error('useSettings must be used within a SettingsProvider')
  }
  return ctx
}
