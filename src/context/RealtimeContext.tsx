import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { io, type Socket } from 'socket.io-client'
import { useAuth } from '@/context/AuthContext'
import { API_BASE_URL, apiRequest } from '@/lib/apiClient'

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error'
export type ChatChannel = 'general' | 'alerts' | 'tasks'
export type MessageKind = 'message' | 'alert' | 'task_share'

export interface PresenceUser {
  id: string
  name: string
  email: string
  role: string
  title?: string
  workspaceName?: string
  onlineSince?: string
  connections?: number
}

export interface ActivityActor {
  userId: string | null
  name: string
  email?: string
  role?: string
}

export interface ActivityEventItem {
  id: string
  type: string
  category: 'task' | 'team' | 'alert' | 'system' | string
  title: string
  description: string
  actor: ActivityActor
  target?: {
    kind?: string
    id?: string | null
    label?: string
    metadata?: Record<string, unknown> | null
  }
  readBy?: string[]
  createdAt?: string
}

export interface LinkedTaskRef {
  id: string
  title: string
  status?: string
  priority?: string
}

export interface WorkspaceMessageItem {
  id: string
  channel: ChatChannel
  kind: MessageKind
  content: string
  sender: {
    userId: string
    name: string
    email?: string
    role?: string
    title?: string
  }
  mentions?: string[]
  linkedTask?: LinkedTaskRef | null
  readBy?: string[]
  createdAt?: string
}

export interface RealtimeNotification {
  id?: string
  toastId?: string
  type?: string
  category: string
  severity?: 'info' | 'warning' | string
  title: string
  message: string
  actor?: ActivityActor
  createdAt?: string
}

export interface TaskRealtimeEvent {
  type: 'task:created' | 'task:updated' | 'task:deleted' | 'task:cleared'
  payload: unknown
}

interface SendMessageInput {
  content: string
  channel?: ChatChannel
  kind?: MessageKind
  linkedTask?: LinkedTaskRef | null
}

interface RealtimeContextValue {
  connectionStatus: ConnectionStatus
  socketError: string
  onlineUsers: PresenceUser[]
  members: PresenceUser[]
  activities: ActivityEventItem[]
  messages: WorkspaceMessageItem[]
  typingByChannel: Record<string, Record<string, string>>
  toasts: RealtimeNotification[]
  unreadCount: number
  sendMessage: (input: SendMessageInput) => Promise<WorkspaceMessageItem | null>
  deleteMessage: (messageId: string) => Promise<{ id: string }>
  sendTyping: (isTyping: boolean, channel?: ChatChannel) => void
  markActivitiesRead: (ids?: string[] | 'all') => Promise<void>
  clearActivityFeed: () => Promise<void>
  refreshHistory: (signal?: AbortSignal) => Promise<void>
  dismissToast: (toastId: string) => void
  subscribeTaskEvents: (listener: (evt: TaskRealtimeEvent) => void) => () => void
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null)

const SOCKET_URL = (
  import.meta.env.VITE_SOCKET_URL || API_BASE_URL.replace(/\/api\/?$/, '')
)
  .trim()
  .replace(/\/+$/, '')

const MAX_ACTIVITIES = 100
const MAX_MESSAGES = 150
const MAX_TOASTS = 4

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated } = useAuth()
  const userId = user?.id ?? null

  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('disconnected')
  const [socketError, setSocketError]           = useState('')
  const [onlineUsers, setOnlineUsers]           = useState<PresenceUser[]>([])
  const [members, setMembers]                   = useState<PresenceUser[]>([])
  const [activities, setActivities]             = useState<ActivityEventItem[]>([])
  const [messages, setMessages]                 = useState<WorkspaceMessageItem[]>([])
  const [typingByChannel, setTypingByChannel]   = useState<Record<string, Record<string, string>>>({})
  const [toasts, setToasts]                     = useState<RealtimeNotification[]>([])

  const socketRef = useRef<Socket | null>(null)
  const taskListenersRef = useRef<Set<(evt: TaskRealtimeEvent) => void>>(new Set())
  const typingTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  const pushToast = useCallback((notification: RealtimeNotification) => {
    const toastId = `${notification.id || Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    setToasts((prev) => [{ ...notification, toastId }, ...prev].slice(0, MAX_TOASTS))
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.toastId !== toastId))
    }, 6000)
  }, [])

  const dismissToast = useCallback((toastId: string) => {
    setToasts((prev) => prev.filter((t) => t.toastId !== toastId))
  }, [])

  const refreshHistory = useCallback(async (signal?: AbortSignal) => {
    if (!isAuthenticated) return
    try {
      const [actRes, msgRes, memRes] = await Promise.all([
        apiRequest<{ data?: ActivityEventItem[] }>('/activity?limit=50', { signal }),
        apiRequest<{ data?: WorkspaceMessageItem[] }>('/chat/messages?limit=80', { signal }),
        apiRequest<{ data?: PresenceUser[] }>('/chat/members', { signal }),
      ])
      if (Array.isArray(actRes?.data)) setActivities(actRes.data)
      if (Array.isArray(msgRes?.data)) setMessages(msgRes.data)
      if (Array.isArray(memRes?.data)) setMembers(memRes.data)
    } catch (err: unknown) {
      if (err instanceof Error && err.name !== 'AbortError') {
        setSocketError((prev) => prev || err.message || 'Failed to load activity history')
      }
    }
  }, [isAuthenticated])

  useEffect(() => {
    if (!isAuthenticated || !userId) {
      if (socketRef.current) {
        socketRef.current.disconnect()
        socketRef.current = null
      }
      setConnectionStatus('disconnected')
      setSocketError('')
      setOnlineUsers([])
      setMembers([])
      setActivities([])
      setMessages([])
      setTypingByChannel({})
      setToasts([])
      return undefined
    }

    const controller = new AbortController()
    void refreshHistory(controller.signal)

    setConnectionStatus('connecting')
    setSocketError('')

    const socket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    })
    socketRef.current = socket

    socket.on('connect', () => {
      setConnectionStatus('connected')
      setSocketError('')
    })

    socket.on('connection:ready', (payload: { onlineUsers?: PresenceUser[] }) => {
      setConnectionStatus('connected')
      if (Array.isArray(payload?.onlineUsers)) {
        setOnlineUsers(payload.onlineUsers)
      }
    })

    socket.on('disconnect', () => {
      setConnectionStatus('disconnected')
    })

    socket.io.on('reconnect_attempt', () => {
      setConnectionStatus('reconnecting')
    })

    socket.on('connect_error', (err: Error) => {
      setConnectionStatus('error')
      setSocketError(err?.message || 'Real-time connection failed')
    })

    socket.on('presence:update', (payload: { onlineUsers?: PresenceUser[] }) => {
      if (Array.isArray(payload?.onlineUsers)) {
        setOnlineUsers(payload.onlineUsers)
      }
    })

    socket.on('activity:new', (event: ActivityEventItem) => {
      if (!event?.id) return
      setActivities((prev) => {
        if (prev.some((item) => item.id === event.id)) return prev
        return [event, ...prev].slice(0, MAX_ACTIVITIES)
      })
    })

    socket.on('activity:cleared', () => {
      setActivities([])
    })

    socket.on('activity:read', ({ ids }: { ids: string[] | 'all' }) => {
      setActivities((prev) =>
        prev.map((item) => {
          if (ids !== 'all' && Array.isArray(ids) && !ids.includes(item.id)) {
            return item
          }
          const readBy = Array.isArray(item.readBy) ? item.readBy : []
          if (readBy.includes(userId)) return item
          return { ...item, readBy: [...readBy, userId] }
        }),
      )
    })

    socket.on('chat:new', (msg: WorkspaceMessageItem) => {
      if (!msg?.id) return
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev
        return [...prev, msg].slice(-MAX_MESSAGES)
      })

      const senderId = msg.sender?.userId
      if (senderId) {
        setTypingByChannel((prev) => {
          const channelMap = { ...(prev[msg.channel] || {}) }
          delete channelMap[senderId]
          return { ...prev, [msg.channel]: channelMap }
        })
      }
    })

    socket.on('chat:deleted', ({ id }: { id: string }) => {
      if (!id) return
      setMessages((prev) => prev.filter((m) => m.id !== id))
    })

    socket.on(
      'chat:typing',
      ({
        userId: typerId,
        name,
        channel = 'general',
        isTyping,
      }: {
        userId: string
        name: string
        channel?: ChatChannel
        isTyping: boolean
      }) => {
        if (!typerId || typerId === userId) return
        const timerKey = `${channel}:${typerId}`
        const existingTimer = typingTimersRef.current.get(timerKey)
        if (existingTimer) clearTimeout(existingTimer)

        setTypingByChannel((prev) => {
          const channelMap = { ...(prev[channel] || {}) }
          if (isTyping) {
            channelMap[typerId] = name
          } else {
            delete channelMap[typerId]
          }
          return { ...prev, [channel]: channelMap }
        })

        if (isTyping) {
          const timeout = setTimeout(() => {
            setTypingByChannel((prev) => {
              const channelMap = { ...(prev[channel] || {}) }
              delete channelMap[typerId]
              return { ...prev, [channel]: channelMap }
            })
            typingTimersRef.current.delete(timerKey)
          }, 4000)
          typingTimersRef.current.set(timerKey, timeout)
        }
      },
    )

    socket.on('notification:new', (notification: RealtimeNotification) => {
      if (!notification) return
      const actorId = notification.actor?.userId
      if (actorId && actorId === userId) return
      pushToast(notification)
    })

    const forwardTaskEvent = (type: TaskRealtimeEvent['type']) => (payload: unknown) => {
      for (const listener of taskListenersRef.current) {
        listener({ type, payload })
      }
    }

    socket.on('task:created', forwardTaskEvent('task:created'))
    socket.on('task:updated', forwardTaskEvent('task:updated'))
    socket.on('task:deleted', forwardTaskEvent('task:deleted'))
    socket.on('task:cleared', forwardTaskEvent('task:cleared'))

    const timersMap = typingTimersRef.current
    return () => {
      controller.abort()
      for (const timer of timersMap.values()) {
        clearTimeout(timer)
      }
      timersMap.clear()
      socket.disconnect()
      if (socketRef.current === socket) {
        socketRef.current = null
      }
    }
  }, [isAuthenticated, userId, pushToast, refreshHistory])

  const sendMessage = useCallback(
    async ({ content, channel = 'general', kind = 'message', linkedTask = null }: SendMessageInput) => {
      const socket = socketRef.current
      if (socket?.connected) {
        return new Promise<WorkspaceMessageItem | null>((resolve, reject) => {
          socket.timeout(5000).emit(
            'chat:send',
            { content, channel, kind, linkedTask },
            (err: unknown, res: { ok?: boolean; error?: string; data?: WorkspaceMessageItem }) => {
              if (err) {
                reject(new Error('Message send timed out'))
                return
              }
              if (!res?.ok) {
                reject(new Error(res?.error || 'Failed to send message'))
                return
              }
              resolve(res.data ?? null)
            },
          )
        })
      }

      const payload = await apiRequest<{ data?: WorkspaceMessageItem }>('/chat/messages', {
        method: 'POST',
        body: { content, channel, kind, linkedTask },
      })
      if (payload?.data) {
        setMessages((prev) =>
          prev.some((m) => m.id === payload.data!.id) ? prev : [...prev, payload.data!],
        )
      }
      return payload?.data ?? null
    },
    [],
  )

  const deleteMessage = useCallback(async (messageId: string) => {
    const socket = socketRef.current
    if (socket?.connected) {
      return new Promise<{ id: string }>((resolve, reject) => {
        socket.timeout(5000).emit(
          'chat:delete',
          { messageId },
          (err: unknown, res: { ok?: boolean; error?: string; data?: { id: string } }) => {
            if (err) {
              reject(new Error('Delete timed out'))
              return
            }
            if (!res?.ok) {
              reject(new Error(res?.error || 'Failed to delete message'))
              return
            }
            resolve(res.data ?? { id: messageId })
          },
        )
      })
    }

    await apiRequest(`/chat/messages/${messageId}`, { method: 'DELETE' })
    setMessages((prev) => prev.filter((m) => m.id !== messageId))
    return { id: messageId }
  }, [])

  const sendTyping = useCallback((isTyping: boolean, channel: ChatChannel = 'general') => {
    const socket = socketRef.current
    if (socket?.connected) {
      socket.emit('chat:typing', { isTyping, channel })
    }
  }, [])

  const markActivitiesRead = useCallback(
    async (ids: string[] | 'all' = 'all') => {
      if (!userId) return
      const body = ids === 'all' ? { all: true } : { ids }
      await apiRequest('/activity/read', { method: 'POST', body })
      setActivities((prev) =>
        prev.map((item) => {
          if (ids !== 'all' && Array.isArray(ids) && !ids.includes(item.id)) {
            return item
          }
          const readBy = Array.isArray(item.readBy) ? item.readBy : []
          if (readBy.includes(userId)) return item
          return { ...item, readBy: [...readBy, userId] }
        }),
      )
    },
    [userId],
  )

  const clearActivityFeed = useCallback(async () => {
    await apiRequest('/activity', { method: 'DELETE' })
    setActivities([])
  }, [])

  const subscribeTaskEvents = useCallback((listener: (evt: TaskRealtimeEvent) => void) => {
    taskListenersRef.current.add(listener)
    return () => {
      taskListenersRef.current.delete(listener)
    }
  }, [])

  const unreadCount = useMemo(() => {
    if (!userId) return 0
    return activities.filter(
      (item) => !Array.isArray(item.readBy) || !item.readBy.includes(userId),
    ).length
  }, [activities, userId])

  return (
    <RealtimeContext.Provider
      value={{
        connectionStatus,
        socketError,
        onlineUsers,
        members,
        activities,
        messages,
        typingByChannel,
        toasts,
        unreadCount,
        sendMessage,
        deleteMessage,
        sendTyping,
        markActivitiesRead,
        clearActivityFeed,
        refreshHistory,
        dismissToast,
        subscribeTaskEvents,
      }}
    >
      {children}
    </RealtimeContext.Provider>
  )
}

export function useRealtime(): RealtimeContextValue {
  const ctx = useContext(RealtimeContext)
  if (!ctx) {
    throw new Error('useRealtime must be used within a RealtimeProvider')
  }
  return ctx
}
