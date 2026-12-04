import { Bot, CornerDownLeft, Loader2, RotateCcw, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/context/AuthContext'
import { apiChat, type ChatMessage } from '@/lib/apiClient'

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
          <code key={i} className="bg-gray-100 text-indigo-700 rounded px-1 py-0.5 text-xs font-mono">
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
        <pre key={`code-${i}`} className="bg-gray-900 text-gray-100 rounded-lg p-3 my-2 text-xs overflow-x-auto font-mono leading-relaxed">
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
        <p key={`h-${i}`} className="text-sm font-semibold text-gray-900 mt-2 mb-0.5">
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
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
      <div
        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-xs font-semibold ${
          isUser ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600 border border-gray-200'
        }`}
      >
        {isUser ? initials : <Bot className="w-3.5 h-3.5" />}
      </div>

      <div
        className={`max-w-[75%] rounded-2xl px-4 py-2.5 shadow-sm ${
          isUser
            ? 'bg-indigo-600 text-white rounded-tr-sm'
            : 'bg-white border border-gray-200 text-gray-800 rounded-tl-sm'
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
    <div className="flex gap-3">
      <div className="w-7 h-7 rounded-full bg-gray-100 border border-gray-200 flex items-center justify-center shrink-0">
        <Bot className="w-3.5 h-3.5 text-gray-500" />
      </div>
      <div className="bg-white border border-gray-200 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
        <div className="flex gap-1 items-center">
          <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:0ms]" />
          <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:150ms]" />
          <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:300ms]" />
        </div>
      </div>
    </div>
  )
}

export default function AIChatPage() {
  const { user } = useAuth()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput]       = useState('')
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')
  const bottomRef   = useRef<HTMLDivElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [input])

  const initials = user?.name
    ? user.name.trim().split(/\s+/).slice(0, 2).map((n) => n[0]?.toUpperCase() ?? '').join('') || 'U'
    : 'U'

  async function sendMessage(text: string) {
    const content = text.trim()
    if (!content || loading) return

    const userMessage: ChatMessage = { role: 'user', content }
    const updated = [...messages, userMessage]
    setMessages(updated)
    setInput('')
    setError('')
    setLoading(true)

    try {
      const reply = await apiChat(updated)
      setMessages((prev) => [...prev, reply])
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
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
    setInput('')
  }

  return (
    <div className="flex flex-col h-full max-h-[calc(100vh-7rem)]">
      <div className="flex items-center justify-between mb-4 shrink-0">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-500" />
            AI Assistant
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Ask anything about tasks, sprints, or project management.
          </p>
        </div>
        {messages.length > 0 && (
          <Button variant="outline" size="sm" onClick={handleClear} className="gap-1.5">
            <RotateCcw className="w-3.5 h-3.5" /> New chat
          </Button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto rounded-xl border border-gray-200 bg-gray-50 p-4 flex flex-col gap-4 min-h-0">
        {messages.length === 0 && !loading && (
          <div className="flex flex-col items-center justify-center h-full gap-6 py-8">
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="w-14 h-14 rounded-2xl bg-indigo-100 flex items-center justify-center">
                <Bot className="w-7 h-7 text-indigo-600" />
              </div>
              <div>
                <p className="font-semibold text-gray-800">PulseWorks AI Assistant</p>
                <p className="text-sm text-gray-500 mt-1 max-w-xs">
                  Your project management copilot. Ask about tasks, planning, writing, or anything team-related.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 justify-center max-w-lg">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void sendMessage(s)}
                  className="text-xs px-3 py-1.5 rounded-full border border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50 hover:border-indigo-400 transition-colors shadow-sm cursor-pointer"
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
          <div className="flex justify-center">
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2 max-w-sm text-center">
              {error}
            </p>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-3 flex gap-2 items-end bg-white border border-gray-200 rounded-xl px-3 py-2.5 shadow-sm shrink-0"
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
          className="flex-1 resize-none bg-transparent text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none leading-relaxed py-0.5"
          style={{ minHeight: '24px', maxHeight: '160px' }}
          disabled={loading}
        />

        <Button
          type="submit"
          size="icon"
          disabled={loading || !input.trim()}
          className="shrink-0 h-8 w-8"
          aria-label="Send message"
        >
          {loading
            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
            : <CornerDownLeft className="w-3.5 h-3.5" />}
        </Button>
      </form>

      <p className="text-[11px] text-gray-400 text-center mt-2 shrink-0">
        AI responses are generated by OpenAI and may be inaccurate. Rate limited to {import.meta.env.VITE_AI_RATE_LIMIT_MAX ?? 20} requests per 15 min.
      </p>
    </div>
  )
}
