import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { MOCK_TASKS, type Task } from '@/lib/mock-data'
import type { TaskFormData } from '@/schemas/taskSchema'

interface TaskContextValue {
  tasks: Task[]
  addTask: (data: TaskFormData) => void
  clearAllTasks: () => void
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')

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
  const [tasks, setTasks] = useState<Task[]>(MOCK_TASKS)

  useEffect(() => {
    if (!API_BASE) return undefined

    const controller = new AbortController()
    fetch(`${API_BASE}/tasks`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (payload?.success && Array.isArray(payload.data) && payload.data.length > 0) {
          setTasks(payload.data.map(normalizeTask))
        }
      })
      .catch(() => {
        // Keep local seed tasks when backend is offline
      })

    return () => controller.abort()
  }, [])

  function addTask(data: TaskFormData) {
    const tempId = crypto.randomUUID()
    const tags = data.tags
      ? data.tags.split(',').map((t) => t.trim()).filter(Boolean)
      : []

    const optimistic: Task = {
      id: tempId,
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
    setTasks((prev) => [optimistic, ...prev])

    if (!API_BASE) return

    fetch(`${API_BASE}/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        title: data.title,
        description: data.description,
        priority: data.priority,
        status: data.status,
        assignee: data.assignee,
        dueDate: data.dueDate,
        tags,
        attachment: data.attachment ?? null,
      }),
    })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (payload?.success && payload.data) {
          const saved = normalizeTask(payload.data)
          setTasks((prev) => prev.map((item) => (item.id === tempId ? saved : item)))
        }
      })
      .catch(() => {
        // Retain optimistic local task if backend is unreachable
      })
  }

  function clearAllTasks() {
    setTasks([])
    if (!API_BASE) return

    fetch(`${API_BASE}/tasks`, {
      method: 'DELETE',
      headers: { Accept: 'application/json' },
    }).catch(() => {})
  }

  return (
    <TaskContext.Provider value={{ tasks, addTask, clearAllTasks }}>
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
