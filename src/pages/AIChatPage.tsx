import { AlertTriangle, Bot, CornerDownLeft, Loader2, RefreshCw, RotateCcw, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/context/AuthContext'
import { ApiError, apiChat, type ChatMessage } from '@/lib/apiClient'

function MarkdownLine({ text }: { text: string }) {
  const parts: Array<{ type: 'text' | 'code' | 'bold'; value: string }> = []
  const regex = /(`[^`]+`|\*\*[^*]+\*\*)/g
  let last = 0
  let match: RegExpExecArray | null

  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) parts.push({ type: 'text', value: text.slice(last, match.index) })
    const raw = match[0]
    if (raw.startsWith('`')) {
      parts.push({ type: 'code', value: raw.slice(1, -1) })
    } else {
      parts.push({ type: 'bold', value: raw.slice(2, -2) })
    }
    last = match.index + raw.length
  }
  if (last < text.length) parts.push({ type: 'text', value: text.slice(last) })

  return (
    <>
      {parts.map((p, i) =>
        p.type === 'bold' ? (
          <strong key={i}>{p.value}</strong>
        ) : p.type === 'code' ? (
          <code
            key={i}
            className="bg-gray-100 dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 rounded px-1 py-0.5 text-xs font-mono"
          >
            {p.value}
          </code>
        ) : (
          <span key={i}>{p.value}</span>
        ),
      )}
    </>
  )
}

function MarkdownContent({ content }: { content: string }) {
  const lines = content.split('\n')
  const nodes: ReactNode[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    if (line.startsWith('```')) {
      const lang = line.slice(3).trim()
      const codeLines: string[] = []
      i++
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i])
        i++
      }
      nodes.push(
        <pre
          key={`code-${i}`}
          className="bg-gray-900 text-gray-100 rounded-lg p-3 my-2 text-xs overflow-x-auto font-mono leading-relaxed"
        >
          {lang && <div className="text-gray-400 text-[10px] mb-1">{lang}</div>}
          <code>{codeLines.join('\n')}</code>
        </pre>,
      )
      i++
      continue
    }

    if (/^[-*]\s/.test(line)) {
      const listItems: string[] = []
      while (i < lines.length && /^[-*]\s/.test(lines[i])) {
        listItems.push(lines[i].replace(/^[-*]\s/, ''))
        i++
      }
      nodes.push(
        <ul key={`ul-${i}`} className="list-disc list-inside space-y-0.5 my-1 pl-1">
          {listItems.map((item, idx) => (
            <li key={idx} className="text-sm leading-relaxed">
              <MarkdownLine text={item} />
            </li>
          ))}
        </ul>,
      )
      continue
    }

    if (/^\d+\.\s/.test(line)) {
      const listItems: string[] = []
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        listItems.push(lines[i].replace(/^\d+\.\s/, ''))
        i++
      }
      nodes.push(
        <ol key={`ol-${i}`} className="list-decimal list-inside space-y-0.5 my-1 pl-1">
          {listItems.map((item, idx) => (
            <li key={idx} className="text-sm leading-relaxed">
              <MarkdownLine text={item} />
            </li>
          ))}
        </ol>,
      )
      continue
    }

    if (/^#{1,3}\s/.test(line)) {
      const text = line.replace(/^#{1,3}\s/, '')
      nodes.push(
        <p key={`h-${i}`} className="text-sm font-semibold text-gray-900 dark:text-slate-100 mt-2 mb-0.5">
          <MarkdownLine text={text} />
        </p>,
      )
      i++
      continue
    }

    if (line.trim() === '') {
      nodes.push(<div key={`sp-${i}`} className="h-1.5" />)
      i++
      continue
    }

    nodes.push(
      <p key={`p-${i}`} className="text-sm leading-relaxed">
        <MarkdownLine text={line} />
      </p>,
    )
    i++
  }

  return <div className="flex flex-col gap-0.5">{nodes}</div>
}

const SUGGESTIONS = [
  'How should I prioritize tasks this sprint?',
  'Write a task description for adding OAuth login.',
  'What makes a good bug report?',
  'Suggest tags for a performance optimization task.',
  'How do I estimate task complexity?',
]

function MessageBubble({ message, initials }: { message: ChatMessage; initials: string }) {
  const isUser = message.role === 'user'
  return (
    <div className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-xs font-semibold ${
          isUser
            ? 'bg-indigo-600 text-white'
            : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 border border-gray-200 dark:border-slate-700'
        }`}
      >
        {isUser ? initials : <Bot className="w-4 h-4" />}
      </div>

      <div
        className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-2.5 shadow-sm break-words ${
          isUser
            ? 'bg-indigo-600 text-white rounded-tr-sm'
            : 'bg-gray-50 dark:bg-slate-800/80 border border-gray-200 dark:border-slate-700 text-gray-800 dark:text-slate-100 rounded-tl-sm'
        }`}
      >
        {isUser ? (
          <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
        ) : (
          <MarkdownContent content={message.content} />
        )}
      </div>
    </div>
  )
}

function TypingIndicator() {
  return (
    <div className="flex items-start gap-3">
      <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 flex items-center justify-center shrink-0">
        <Bot className="w-4 h-4 text-gray-500 dark:text-slate-400" />
      </div>
      <div className="bg-gray-50 dark:bg-slate-800/80 border border-gray-200 dark:border-slate-700 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
        <div className="flex gap-1 items-center">
          <span className="w-1.5 h-1.5 bg-gray-400 dark:bg-slate-500 rounded-full animate-bounce [animation-delay:0ms]" />
          <span className="w-1.5 h-1.5 bg-gray-400 dark:bg-slate-500 rounded-full animate-bounce [animation-delay:150ms]" />
          <span className="w-1.5 h-1.5 bg-gray-400 dark:bg-slate-500 rounded-full animate-bounce [animation-delay:300ms]" />
        </div>
      </div>
    </div>
  )
}

export default function AIChatPage() {
  const { user } = useAuth()
  const [messages, setMessages]         = useState<ChatMessage[]>([])
  const [input, setInput]               = useState('')
  const [loading, setLoading]           = useState(false)
  const [error, setError]               = useState('')
  const [unconfigured, setUnconfigured] = useState(false)
  const bottomRef   = useRef<HTMLDivElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading, error])

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [input])

  const initials = user?.name
    ? user.name.trim().split(/\s+/).slice(0, 2).map((n) => n[0]?.toUpperCase() ?? '').join('') || 'U'
    : 'U'

  async function requestReply(conversation: ChatMessage[]) {
    setError('')
    setUnconfigured(false)
    setLoading(true)

    try {
      const reply = await apiChat(conversation)
      setMessages((prev) => [...prev, reply])
    } catch (err: unknown) {
      if (err instanceof ApiError && err.code === 'AI_NOT_CONFIGURED') {
        setUnconfigured(true)
        setError(
          'OpenAI API key is not configured on the backend. Add OPENAI_API_KEY to pulseworks-backend/.env and restart the server.',
        )
      } else {
        setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  async function sendMessage(text: string) {
    const content = text.trim()
    if (!content || loading) return

    const userMessage: ChatMessage = { role: 'user', content }
    const updated = [...messages, userMessage]
    setMessages(updated)
    setInput('')
    await requestReply(updated)
  }

  async function handleRetry() {
    if (loading || messages.length === 0) return
    const last = messages[messages.length - 1]
    if (last?.role !== 'user') return
    await requestReply(messages)
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!loading && input.trim()) void sendMessage(input)
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (!loading && input.trim()) void sendMessage(input)
    }
  }

  function handleClear() {
    setMessages([])
    setError('')
    setUnconfigured(false)
    setInput('')
  }

  const canRetry = Boolean(error && !loading && messages.length > 0 && messages[messages.length - 1]?.role === 'user')

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto w-full min-h-[420px]">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 pb-3 shrink-0">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-slate-100 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            AI Assistant
          </h1>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">
            Ask anything about tasks, sprints, or project management.
          </p>
        </div>
        {messages.length > 0 && (
          <Button variant="outline" size="sm" onClick={handleClear} className="gap-1.5 shrink-0">
            <RotateCcw className="w-3.5 h-3.5" /> New Chat
          </Button>
        )}
      </div>

      {/* Messages Container */}
      <div className="flex-1 min-h-0 overflow-y-auto rounded-2xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-6 flex flex-col gap-4 shadow-sm">
        {messages.length === 0 && !loading && (
          <div className="flex flex-col items-center justify-center flex-1 gap-6 py-8">
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900 flex items-center justify-center">
                <Bot className="w-7 h-7 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <p className="font-semibold text-gray-800 dark:text-slate-100">PulseWorks AI Assistant</p>
                <p className="text-sm text-gray-500 dark:text-slate-400 mt-1 max-w-sm">
                  Your project management copilot. Ask about tasks, sprint planning, writing, or team workflows.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 justify-center max-w-lg">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void sendMessage(s)}
                  className="text-xs px-3.5 py-2 rounded-full border border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100/70 dark:hover:bg-indigo-900/60 transition-colors cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, idx) => (
          <MessageBubble key={idx} message={msg} initials={initials} />
        ))}

        {loading && <TypingIndicator />}

        {error && (
          <div className="flex justify-center pt-1">
            <div
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs rounded-xl px-4 py-3 w-full max-w-xl border ${
                unconfigured
                  ? 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300'
                  : 'bg-red-50 border-red-200 text-red-700 dark:bg-red-950/40 dark:border-red-800 dark:text-red-300'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="flex flex-col gap-0.5">
                  <span className="font-semibold">
                    {unconfigured ? 'OpenAI API Key Required' : 'AI Request Failed'}
                  </span>
                  <span>{error}</span>
                </div>
              </div>
              {canRetry && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleRetry()}
                  className="shrink-0 gap-1.5 self-end sm:self-center"
                >
                  <RefreshCw className="w-3 h-3" /> Retry
                </Button>
              )}
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Fixed Bottom Composer */}
      <form
        onSubmit={handleSubmit}
        className="mt-3 flex gap-2.5 items-end bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl px-3.5 py-2.5 shadow-sm shrink-0"
      >
        <div className="w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center text-white text-xs font-semibold shrink-0 mb-0.5">
          {initials}
        </div>

        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Message AI Assistant… (Enter to send, Shift+Enter for new line)"
          rows={1}
          className="flex-1 resize-none bg-transparent text-sm text-gray-800 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:outline-none leading-relaxed py-0.5"
          style={{ minHeight: '24px', maxHeight: '160px' }}
          disabled={loading}
        />

        <Button
          type="submit"
          size="icon"
          disabled={loading || !input.trim()}
          className="shrink-0 h-8 w-8 rounded-xl"
          aria-label="Send message"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CornerDownLeft className="w-3.5 h-3.5" />}
        </Button>
      </form>

      <p className="text-[11px] text-gray-400 dark:text-slate-500 text-center mt-2 shrink-0">
        AI responses are generated by OpenAI via your backend. Rate limited to {import.meta.env.VITE_AI_RATE_LIMIT_MAX ?? 20} requests per 15 min.
      </p>
    </div>
  )
}
