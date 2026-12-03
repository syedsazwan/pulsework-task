import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { apiRequest } from '@/lib/apiClient'

export type UserRole = 'admin' | 'member'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: UserRole
  title?: string
  workspaceName?: string
  theme?: 'light' | 'dark'
  notifications?: {
    emailAlerts?: boolean
    taskReminders?: boolean
    weeklyDigest?: boolean
    slackIntegration?: boolean
  }
  isActive?: boolean
}

interface AuthResponsePayload {
  success?: boolean
  data?: {
    user?: AuthUser
  }
}

interface AuthContextValue {
  user: AuthUser | null
  loading: boolean
  isAuthenticated: boolean
  isAdmin: boolean
  isMember: boolean
  login: (creds: { email: string; password: string }) => Promise<AuthUser | null>
  register: (data: { name: string; email: string; password: string; title?: string }) => Promise<AuthUser | null>
  logout: () => Promise<void>
  updateProfile: (updates: Record<string, unknown>) => Promise<AuthUser | null>
  refreshUser: (signal?: AbortSignal) => Promise<AuthUser | null>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser]       = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState<boolean>(true)

  const refreshUser = useCallback(async (signal?: AbortSignal): Promise<AuthUser | null> => {
    try {
      const payload = await apiRequest<AuthResponsePayload>('/auth/me', { signal })
      const nextUser = payload?.data?.user ?? null
      setUser(nextUser)
      return nextUser
    } catch {
      setUser(null)
      return null
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void refreshUser(controller.signal)
    return () => controller.abort()
  }, [refreshUser])

  async function login({ email, password }: { email: string; password: string }): Promise<AuthUser | null> {
    const payload = await apiRequest<AuthResponsePayload>('/auth/login', {
      method: 'POST',
      body: { email, password },
    })
    const nextUser = payload?.data?.user ?? null
    setUser(nextUser)
    return nextUser
  }

  async function register({
    name,
    email,
    password,
    title,
  }: {
    name: string
    email: string
    password: string
    title?: string
  }): Promise<AuthUser | null> {
    const payload = await apiRequest<AuthResponsePayload>('/auth/register', {
      method: 'POST',
      body: { name, email, password, ...(title ? { title } : {}) },
    })
    const nextUser = payload?.data?.user ?? null
    setUser(nextUser)
    return nextUser
  }

  async function logout(): Promise<void> {
    try {
      await apiRequest('/auth/logout', { method: 'POST' })
    } finally {
      setUser(null)
    }
  }

  async function updateProfile(updates: Record<string, unknown>): Promise<AuthUser | null> {
    const payload = await apiRequest<AuthResponsePayload>('/auth/me', {
      method: 'PATCH',
      body: updates,
    })
    const nextUser = payload?.data?.user ?? null
    if (nextUser) {
      setUser(nextUser)
    }
    return nextUser
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        isMember: user?.role === 'member',
        login,
        register,
        logout,
        updateProfile,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}
