import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useRealtime } from '@/context/RealtimeContext'
import { apiRequest } from '@/lib/apiClient'
import type { Task } from '@/lib/mock-data'
import type { TaskFormData } from '@/schemas/taskSchema'

interface TaskContextValue {
  tasks: Task[]
  loadingTasks: boolean
  taskError: string
  clearTaskError: () => void
  setTaskError: (msg: string) => void
  refreshTasks: () => Promise<void>
  addTask: (data: TaskFormData) => Promise<void>
  updateTask: (id: string, updates: Partial<Task>) => Promise<Task | null>
  deleteTask: (id: string) => Promise<void>
  clearAllTasks: () => Promise<void>
}

const TaskContext = createContext<TaskContextValue | null>(null)

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'U'
  )
}

function normalizeTask(raw: Partial<Task> & { _id?: string }): Task {
  const assignee = raw.assignee ?? 'Unassigned'
  return {
    id: raw.id ?? raw._id ?? crypto.randomUUID(),
    title: raw.title ?? '',
    description: raw.description ?? '',
    priority: raw.priority ?? 'medium',
    status: raw.status ?? 'todo',
    assignee,
    avatarInitials: raw.avatarInitials ?? getInitials(assignee),
    dueDate: raw.dueDate ?? '',
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    progress: typeof raw.progress === 'number' ? raw.progress : 0,
    attachment: raw.attachment?.url ? raw.attachment : null,
  }
}

export function TaskProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth()
  const { subscribeTaskEvents } = useRealtime()
  const [tasks, setTasks]               = useState<Task[]>([])
  const [loadingTasks, setLoadingTasks] = useState(false)
  const [taskError, setTaskError]       = useState('')

  const refreshTasks = useCallback(async (signal?: AbortSignal) => {
    if (!isAuthenticated) {
      setTasks([])
      setLoadingTasks(false)
      setTaskError('')
      return
    }
    setLoadingTasks(true)
    setTaskError('')
    try {
      const payload = await apiRequest<{ success?: boolean; data?: Array<Partial<Task> & { _id?: string }> }>('/tasks', {
        signal,
      })
      if (payload?.success && Array.isArray(payload.data)) {
        setTasks(payload.data.map(normalizeTask))
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return
      setTaskError(err instanceof Error ? err.message : 'Failed to load tasks from server')
    } finally {
      if (!signal?.aborted) setLoadingTasks(false)
    }
  }, [isAuthenticated])

  useEffect(() => {
    const controller = new AbortController()
    void refreshTasks(controller.signal)
    return () => controller.abort()
  }, [refreshTasks])

  useEffect(() => {
    if (!isAuthenticated) return undefined
    return subscribeTaskEvents(({ type, payload }) => {
      const p = payload as (Partial<Task> & { _id?: string; id?: string }) | undefined
      if (type === 'task:created' && p?.id) {
        const next = normalizeTask(p)
        setTasks((prev) => (prev.some((t) => t.id === next.id) ? prev : [next, ...prev]))
      } else if (type === 'task:updated' && p?.id) {
        const next = normalizeTask(p)
        setTasks((prev) => prev.map((t) => (t.id === next.id ? next : t)))
      } else if (type === 'task:deleted' && p?.id) {
        setTasks((prev) => prev.filter((t) => t.id !== p.id))
      } else if (type === 'task:cleared') {
        setTasks([])
      }
    })
  }, [isAuthenticated, subscribeTaskEvents])

  async function addTask(data: TaskFormData) {
    setTaskError('')
    const tags = data.tags
      ? data.tags.split(',').map((t) => t.trim()).filter(Boolean)
      : []

    if (!isAuthenticated) {
      const localTask: Task = {
        id: crypto.randomUUID(),
        title: data.title,
        description: data.description,
        priority: data.priority,
        status: data.status,
        assignee: data.assignee,
        avatarInitials: getInitials(data.assignee),
        dueDate: data.dueDate,
        tags,
        progress: 0,
        attachment: data.attachment ?? null,
      }
      setTasks((prev) => [localTask, ...prev])
      return
    }

    const payload = await apiRequest<{ success?: boolean; data?: Partial<Task> & { _id?: string } }>('/tasks', {
      method: 'POST',
      body: {
        title: data.title,
        description: data.description,
        priority: data.priority,
        status: data.status,
        assignee: data.assignee,
        dueDate: data.dueDate,
        tags,
        attachment: data.attachment ?? null,
      },
    })

    if (payload?.success && payload.data) {
      const saved = normalizeTask(payload.data)
      setTasks((prev) => (prev.some((t) => t.id === saved.id) ? prev : [saved, ...prev]))
    }
  }

  async function updateTask(id: string, updates: Partial<Task>): Promise<Task | null> {
    setTaskError('')
    if (!isAuthenticated) {
      let updatedLocal: Task | null = null
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t
          updatedLocal = { ...t, ...updates }
          return updatedLocal
        }),
      )
      return updatedLocal
    }

    const payload = await apiRequest<{ success?: boolean; data?: Partial<Task> & { _id?: string } }>(`/tasks/${id}`, {
      method: 'PATCH',
      body: updates,
    })
    if (payload?.success && payload.data) {
      const next = normalizeTask(payload.data)
      setTasks((prev) => prev.map((t) => (t.id === id ? next : t)))
      return next
    }
    return null
  }

  async function deleteTask(id: string) {
    setTaskError('')
    if (!isAuthenticated) {
      setTasks((prev) => prev.filter((t) => t.id !== id))
      return
    }
    await apiRequest(`/tasks/${id}`, { method: 'DELETE' })
    setTasks((prev) => prev.filter((t) => t.id !== id))
  }

  async function clearAllTasks() {
    setTaskError('')
    if (isAuthenticated) {
      await apiRequest('/tasks', { method: 'DELETE' })
    }
    setTasks([])
  }

  return (
    <TaskContext.Provider
      value={{
        tasks,
        loadingTasks,
        taskError,
        clearTaskError: () => setTaskError(''),
        setTaskError,
        refreshTasks: () => refreshTasks(),
        addTask,
        updateTask,
        deleteTask,
        clearAllTasks,
      }}
    >
      {children}
    </TaskContext.Provider>
  )
}

export function useTasks(): TaskContextValue {
  const ctx = useContext(TaskContext)
  if (!ctx) {
    throw new Error('useTasks must be used within a TaskProvider')
  }
  return ctx
}
