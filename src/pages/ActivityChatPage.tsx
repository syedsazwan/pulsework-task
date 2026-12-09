import {
  Activity,
  AlertTriangle,
  AtSign,
  BellRing,
  CheckCheck,
  CheckCircle2,
  Hash,
  Link2,
  MessageSquare,
  PlusCircle,
  Radio,
  RefreshCw,
  Search,
  Send,
  Trash2,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { useAuth } from '@/context/AuthContext'
import {
  useRealtime,
  type ChatChannel,
  type PresenceUser,
} from '@/context/RealtimeContext'
import { useTasks } from '@/context/TaskContext'
import { cn } from '@/lib/utils'

const ACTIVITY_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'task', label: 'Tasks' },
  { value: 'team', label: 'Team' },
  { value: 'alert', label: 'Alerts' },
] as const

const CHAT_CHANNELS: Array<{ id: ChatChannel; label: string; desc: string }> = [
  { id: 'general', label: 'general', desc: 'Team conversation & @mentions' },
  { id: 'alerts',  label: 'alerts',  desc: 'Priority workspace broadcasts' },
  { id: 'tasks',   label: 'tasks',   desc: 'Task coordination & handoffs' },
]

function getInitials(name: string): string {
  if (!name.trim()) return '?'
  return (
    name
      .trim()
      .split(/\s+/)
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || '?'
  )
}

function formatRelativeTime(iso?: string): string {
  if (!iso) return 'just now'
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  if (diffSec < 10) return 'just now'
  if (diffSec < 60) return `${diffSec}s ago`
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  return new Date(iso).toLocaleDateString()
}

function formatClockTime(iso?: string): string {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function getEventStyle(type: string) {
  switch (type) {
    case 'task.created':
      return { icon: PlusCircle, bg: 'bg-indigo-50 text-indigo-600 border-indigo-200' }
    case 'task.updated':
      return { icon: CheckCircle2, bg: 'bg-blue-50 text-blue-600 border-blue-200' }
    case 'task.deleted':
    case 'task.cleared':
      return { icon: Trash2, bg: 'bg-red-50 text-red-600 border-red-200' }
    case 'user.joined':
    case 'user.updated':
    case 'user.deleted':
      return { icon: UserPlus, bg: 'bg-emerald-50 text-emerald-600 border-emerald-200' }
    case 'chat.alert':
      return { icon: AlertTriangle, bg: 'bg-amber-50 text-amber-600 border-amber-200' }
    default:
      return { icon: Activity, bg: 'bg-gray-100 text-gray-600 border-gray-200' }
  }
}

function renderMessageWithMentions(text: string) {
  const parts = String(text).split(/(@[a-zA-Z0-9._-]+)/g)
  return parts.map((part, idx) =>
    part.startsWith('@') && part.length > 1 ? (
      <span
        key={idx}
        className="inline-block bg-indigo-100 text-indigo-700 font-semibold px-1.5 py-0.5 rounded text-xs"
      >
        {part}
      </span>
    ) : (
      <span key={idx}>{part}</span>
    ),
  )
}

export default function ActivityChatPage() {
  const { user, isAdmin } = useAuth()
  const { tasks } = useTasks()
  const {
    connectionStatus,
    socketError,
    onlineUsers,
    members,
    activities,
    messages,
    typingByChannel,
    unreadCount,
    sendMessage,
    deleteMessage,
    sendTyping,
    markActivitiesRead,
    clearActivityFeed,
    refreshHistory,
  } = useRealtime()

  const userId = user?.id ?? ''

  const [activityFilter, setActivityFilter]         = useState<'all' | 'task' | 'team' | 'alert'>('all')
  const [activitySearch, setActivitySearch]         = useState('')
  const [unreadOnly, setUnreadOnly]                 = useState(false)
  const [channel, setChannel]                       = useState<ChatChannel>('general')
  const [draft, setDraft]                           = useState('')
  const [isAlertMode, setIsAlertMode]               = useState(false)
  const [selectedTaskId, setSelectedTaskId]         = useState('')
  const [showMentionsPicker, setShowMentionsPicker] = useState(false)
  const [sending, setSending]                       = useState(false)
  const [chatError, setChatError]                   = useState('')

  const messagesEndRef = useRef<HTMLDivElement | null>(null)
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const filteredActivities = useMemo(() => {
    return activities.filter((item) => {
      if (activityFilter !== 'all' && item.category !== activityFilter) return false
      const isUnread = !Array.isArray(item.readBy) || !item.readBy.includes(userId)
      if (unreadOnly && !isUnread) return false
      if (activitySearch.trim()) {
        const q = activitySearch.toLowerCase()
        const hay = `${item.title} ${item.description} ${item.actor?.name || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [activities, activityFilter, activitySearch, unreadOnly, userId])

  const channelMessages = useMemo(
    () => messages.filter((m) => (m.channel || 'general') === channel),
    [messages, channel],
  )

  const activeTypers = useMemo(
    () => Object.values(typingByChannel[channel] || {}),
    [typingByChannel, channel],
  )

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [channelMessages.length, channel])

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    }
  }, [])

  function handleDraftChange(value: string) {
    setDraft(value)
    sendTyping(Boolean(value.trim()), channel)
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    if (value.trim()) {
      typingTimeoutRef.current = setTimeout(() => {
        sendTyping(false, channel)
      }, 2000)
    }
  }

  function handleInsertMention(member: PresenceUser) {
    const token = member.name.split(/\s+/)[0]
    setDraft((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}@${token} `)
    setShowMentionsPicker(false)
  }

  async function handleSend(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const content = draft.trim()
    if (!content) return

    const linkedObj = selectedTaskId ? tasks.find((t) => t.id === selectedTaskId) : null
    const linkedTask = linkedObj
      ? { id: linkedObj.id, title: linkedObj.title, status: linkedObj.status, priority: linkedObj.priority }
      : null

    const kind =
      isAlertMode || channel === 'alerts'
        ? 'alert'
        : linkedTask
          ? 'task_share'
          : 'message'

    setSending(true)
    setChatError('')
    try {
      await sendMessage({ content, channel, kind, linkedTask })
      setDraft('')
      setIsAlertMode(false)
      setSelectedTaskId('')
      sendTyping(false, channel)
    } catch (err: unknown) {
      setChatError(err instanceof Error ? err.message : 'Failed to send message')
    } finally {
      setSending(false)
    }
  }

  const isConnected = connectionStatus === 'connected'

  return (
    <div className="flex flex-col gap-5 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-slate-100 flex items-center gap-2">
            <Radio className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            Live Activity &amp; Team Chat
          </h1>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">
            Real-time task updates, @mention alerts, and workspace presence via Socket.IO.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border',
              isConnected
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-700 border-amber-200',
            )}
          >
            {isConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span className="capitalize">{connectionStatus}</span>
          </span>
          <Button variant="outline" size="sm" onClick={() => void refreshHistory()}>
            <RefreshCw className="w-3.5 h-3.5" /> Sync
          </Button>
        </div>
      </div>

      {socketError && (
        <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg px-4 py-2.5 text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{socketError}</span>
        </div>
      )}

      {/* Online presence bar */}
      <Card>
        <CardContent className="pt-4 pb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-gray-600">
            <Users className="w-4 h-4 text-indigo-500" />
            <span>{onlineUsers.length} online now</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {onlineUsers.map((u) => (
              <span
                key={u.id}
                className="inline-flex items-center gap-1.5 text-xs bg-gray-100 text-gray-700 px-2.5 py-1 rounded-full"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {u.name}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Activity Feed */}
        <Card className="lg:col-span-5 flex flex-col max-h-[640px]">
          <CardHeader className="border-b border-gray-100 pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <BellRing className="w-4 h-4 text-indigo-600" />
                Activity Feed
                {unreadCount > 0 && (
                  <span className="text-[11px] bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
                    {unreadCount} unread
                  </span>
                )}
              </CardTitle>
              <div className="flex items-center gap-1.5">
                {unreadCount > 0 && (
                  <Button variant="ghost" size="sm" onClick={() => void markActivitiesRead('all')}>
                    <CheckCheck className="w-3.5 h-3.5" /> Read all
                  </Button>
                )}
                {isAdmin && activities.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={() => void clearActivityFeed()} className="text-red-600">
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              {ACTIVITY_FILTERS.map((f) => (
                <Button
                  key={f.value}
                  variant={activityFilter === f.value ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setActivityFilter(f.value)}
                >
                  {f.label}
                </Button>
              ))}
              <Button
                variant={unreadOnly ? 'default' : 'outline'}
                size="sm"
                onClick={() => setUnreadOnly((v) => !v)}
              >
                Unread
              </Button>
            </div>

            <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg px-2.5 h-8 mt-2">
              <Search className="w-3.5 h-3.5 text-gray-400" />
              <input
                value={activitySearch}
                onChange={(e) => setActivitySearch(e.target.value)}
                placeholder="Filter activity…"
                className="bg-transparent text-xs text-gray-700 focus:outline-none w-full"
              />
            </div>
          </CardHeader>

          <CardContent className="p-0 overflow-y-auto divide-y divide-gray-100 flex-1">
            {filteredActivities.length === 0 ? (
              <div className="py-12 text-center text-xs text-gray-400">No activity events yet.</div>
            ) : (
              filteredActivities.map((item) => {
                const style = getEventStyle(item.type)
                const Icon = style.icon
                const isUnread = !Array.isArray(item.readBy) || !item.readBy.includes(userId)
                return (
                  <div
                    key={item.id}
                    className={cn('flex items-start gap-3 px-4 py-3', isUnread && 'bg-indigo-50/40')}
                  >
                    <div className={cn('w-8 h-8 rounded-lg border flex items-center justify-center shrink-0', style.bg)}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-gray-800 truncate">{item.title}</p>
                        <span className="text-[11px] text-gray-400 shrink-0">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-gray-600 mt-0.5 leading-relaxed">{item.description}</p>
                    </div>
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>

        {/* Right: Workspace Chat */}
        <Card className="lg:col-span-7 flex flex-col max-h-[640px]">
          <CardHeader className="border-b border-gray-100 pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-indigo-600" />
                Workspace Chat
              </CardTitle>
              <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg">
                {CHAT_CHANNELS.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setChannel(ch.id)}
                    className={cn(
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors',
                      channel === ch.id
                        ? 'bg-white text-indigo-600 shadow-sm'
                        : 'text-gray-600 hover:text-gray-900',
                    )}
                  >
                    <Hash className="w-3 h-3" />
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>
          </CardHeader>

          <CardContent className="flex-1 overflow-y-auto p-4 flex flex-col gap-3 min-h-[280px]">
            {channelMessages.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-xs text-gray-400">
                No messages in #{channel} yet. Start the conversation below!
              </div>
            ) : (
              channelMessages.map((msg) => {
                const isMine = msg.sender?.userId === userId
                const canDelete = isMine || isAdmin
                return (
                  <div
                    key={msg.id}
                    className={cn(
                      'rounded-xl border p-3 flex flex-col gap-1.5',
                      msg.kind === 'alert'
                        ? 'bg-amber-50/70 border-amber-200'
                        : isMine
                          ? 'bg-indigo-50/50 border-indigo-100'
                          : 'bg-white border-gray-200',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-6 h-6 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                          {getInitials(msg.sender?.name || 'U')}
                        </div>
                        <span className="text-xs font-semibold text-gray-800 truncate">
                          {msg.sender?.name}
                        </span>
                        {msg.kind === 'alert' && (
                          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                            Alert
                          </span>
                        )}
                        <span className="text-[11px] text-gray-400">
                          {formatClockTime(msg.createdAt)}
                        </span>
                      </div>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void deleteMessage(msg.id)}
                          aria-label="Delete message"
                          className="text-gray-400 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
                      {renderMessageWithMentions(msg.content)}
                    </p>
                    {msg.linkedTask && (
                      <div className="inline-flex items-center gap-1.5 text-xs bg-gray-100 text-gray-700 px-2.5 py-1 rounded-md self-start">
                        <Link2 className="w-3 h-3 text-indigo-500" />
                        <span className="font-medium">{msg.linkedTask.title}</span>
                        <span className="text-gray-400">({msg.linkedTask.status})</span>
                      </div>
                    )}
                  </div>
                )
              })
            )}
            <div ref={messagesEndRef} />
          </CardContent>

          {/* Typing indicator & Composer */}
          <div className="border-t border-gray-100 p-3 flex flex-col gap-2">
            {activeTypers.length > 0 && (
              <p className="text-xs text-indigo-600 italic">
                {activeTypers.join(', ')} {activeTypers.length === 1 ? 'is' : 'are'} typing…
              </p>
            )}

            {chatError && (
              <div className="flex items-center justify-between bg-red-50 border border-red-200 text-red-700 rounded-lg px-3 py-1.5 text-xs">
                <span>{chatError}</span>
                <button type="button" onClick={() => setChatError('')} className="cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {showMentionsPicker && (
              <div className="flex flex-wrap gap-1.5 bg-gray-50 border border-gray-200 rounded-lg p-2">
                {members.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleInsertMention(m)}
                    className="text-xs px-2 py-1 rounded bg-white border border-gray-200 hover:border-indigo-300 text-gray-700 cursor-pointer"
                  >
                    @{m.name.split(/\s+/)[0]}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={(e) => void handleSend(e)} className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant={showMentionsPicker ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setShowMentionsPicker((v) => !v)}
                >
                  <AtSign className="w-3.5 h-3.5" /> Mention
                </Button>
                <Button
                  type="button"
                  variant={isAlertMode ? 'danger' : 'outline'}
                  size="sm"
                  onClick={() => setIsAlertMode((v) => !v)}
                >
                  <AlertTriangle className="w-3.5 h-3.5" /> Priority Alert
                </Button>
                <select
                  value={selectedTaskId}
                  onChange={(e) => setSelectedTaskId(e.target.value)}
                  className="h-8 rounded-lg border border-gray-300 bg-white px-2 text-xs text-gray-700 max-w-[180px]"
                >
                  <option value="">Link task (optional)</option>
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>{t.title}</option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2">
                <input
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  placeholder={`Message #${channel}…`}
                  className="flex-1 h-9 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  disabled={sending}
                />
                <Button type="submit" disabled={sending || !draft.trim()}>
                  <Send className="w-4 h-4" /> Send
                </Button>
              </div>
            </form>
          </div>
        </Card>
      </div>
    </div>
  )
}
