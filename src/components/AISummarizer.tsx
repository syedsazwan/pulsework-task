import { Bot, ChevronDown, ChevronUp, Loader2, Sparkles, TriangleAlert } from 'lucide-react'
import { useState, type MouseEvent } from 'react'
import { apiSummarizeTask } from '@/lib/apiClient'
import type { Task } from '@/lib/mock-data'

interface AISummarizerProps {
  task: Task
}

type SummarizerState = 'idle' | 'loading' | 'done' | 'error'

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
      setErrorMsg(err instanceof Error ? err.message : 'AI summarization failed.')
      setState('error')
    }
  }

  return (
    <div className="flex flex-col gap-1.5 pt-1">
      <button
        type="button"
        onClick={(e) => void handleSummarize(e)}
        disabled={state === 'loading'}
        className="flex items-center gap-1.5 self-start text-xs font-medium text-indigo-600 hover:text-indigo-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
        title="Generate an AI summary for this task"
      >
        {state === 'loading'
          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
          : <Sparkles className="w-3.5 h-3.5" />}
        {state === 'loading' ? 'Summarizing…' : state === 'done' ? 'Re-summarize' : state === 'error' ? 'Retry AI Summary' : 'AI Summary'}
      </button>

      {(state === 'done' || state === 'error') && (
        <div
          className={`rounded-lg border text-xs p-2.5 ${
            state === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-indigo-50 border-indigo-100 text-gray-700'
          }`}
        >
          <div className="flex items-center justify-between mb-1 gap-2">
            <span className={`flex items-center gap-1 font-medium ${state === 'error' ? 'text-red-700' : 'text-indigo-700'}`}>
              {state === 'error'
                ? <TriangleAlert className="w-3 h-3 text-red-500" />
                : <Bot className="w-3 h-3" />}
              {state === 'error' ? 'Error' : 'AI Summary'}
            </span>
            <button
              type="button"
              onClick={() => setExpanded((x) => !x)}
              className="text-gray-400 hover:text-gray-600 cursor-pointer"
              aria-label={expanded ? 'Collapse' : 'Expand'}
            >
              {expanded
                ? <ChevronUp className="w-3 h-3" />
                : <ChevronDown className="w-3 h-3" />}
            </button>
          </div>

          {expanded && (
            <p className="leading-relaxed">
              {state === 'error' ? errorMsg : summary}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
