import { Bot, ChevronDown, ChevronUp, Loader2, RefreshCw, Sparkles, TriangleAlert } from 'lucide-react'
import { useState, type MouseEvent } from 'react'
import { ApiError, apiSummarizeTask } from '@/lib/apiClient'
import type { Task } from '@/lib/mock-data'

interface AISummarizerProps {
  task: Task
}

type SummarizerState = 'idle' | 'loading' | 'done' | 'error' | 'unconfigured'

export default function AISummarizer({ task }: AISummarizerProps) {
  const [state, setState]       = useState<SummarizerState>('idle')
  const [summary, setSummary]   = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [expanded, setExpanded] = useState(true)

  async function handleSummarize(e: MouseEvent<HTMLButtonElement>) {
    e.stopPropagation()
    if (state === 'loading') return

    setState('loading')
    setSummary('')
    setErrorMsg('')
    setExpanded(true)

    try {
      const text = await apiSummarizeTask({
        taskId: task.id,
        title: task.title,
        description: task.description,
        priority: task.priority,
        status: task.status,
        assignee: task.assignee,
        dueDate: task.dueDate,
        tags: Array.isArray(task.tags) ? task.tags : [],
      })
      setSummary(text)
      setState('done')
    } catch (err: unknown) {
      if (err instanceof ApiError && err.code === 'AI_NOT_CONFIGURED') {
        setErrorMsg('OpenAI API key is not configured. Add OPENAI_API_KEY to pulseworks-backend/.env and restart the server.')
        setState('unconfigured')
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'AI summarization failed.')
        setState('error')
      }
    }
  }

  return (
    <div className="flex flex-col gap-1.5 pt-1">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={(e) => void handleSummarize(e)}
          disabled={state === 'loading'}
          className="flex items-center gap-1.5 self-start text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          title="Generate an AI summary for this task"
        >
          {state === 'loading' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : state === 'error' || state === 'unconfigured' ? (
            <RefreshCw className="w-3.5 h-3.5" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          {state === 'loading'
            ? 'Summarizing…'
            : state === 'done'
              ? 'Re-summarize'
              : state === 'error' || state === 'unconfigured'
                ? 'Retry AI Summary'
                : 'AI Summary'}
        </button>
      </div>

      {(state === 'done' || state === 'error' || state === 'unconfigured') && (
        <div
          className={`rounded-lg border text-xs p-2.5 ${
            state === 'unconfigured'
              ? 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300'
              : state === 'error'
                ? 'bg-red-50 border-red-200 text-red-700 dark:bg-red-950/40 dark:border-red-800 dark:text-red-300'
                : 'bg-indigo-50 border-indigo-100 text-gray-700 dark:bg-indigo-950/40 dark:border-indigo-900 dark:text-slate-200'
          }`}
        >
          <div className="flex items-center justify-between mb-1 gap-2">
            <span
              className={`flex items-center gap-1 font-medium ${
                state === 'unconfigured'
                  ? 'text-amber-800 dark:text-amber-300'
                  : state === 'error'
                    ? 'text-red-700 dark:text-red-300'
                    : 'text-indigo-700 dark:text-indigo-300'
              }`}
            >
              {state === 'done' ? (
                <Bot className="w-3 h-3" />
              ) : (
                <TriangleAlert className="w-3 h-3" />
              )}
              {state === 'unconfigured'
                ? 'AI Configuration Required'
                : state === 'error'
                  ? 'Error'
                  : 'AI Summary'}
            </span>
            <button
              type="button"
              onClick={() => setExpanded((x) => !x)}
              className="text-gray-400 hover:text-gray-600 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
              aria-label={expanded ? 'Collapse' : 'Expand'}
            >
              {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          </div>

          {expanded && (
            <p className="leading-relaxed">
              {state === 'done' ? summary : errorMsg}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
