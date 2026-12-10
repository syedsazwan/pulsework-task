const DEFAULT_API_BASE = 'http://localhost:4000/api'

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE
)
  .trim()
  .replace(/\/+$/, '')

export class ApiError extends Error {
  status: number
  code: string
  details?: unknown

  constructor(
    message: string,
    { status = 500, code = 'API_ERROR', details }: { status?: number; code?: string; details?: unknown } = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

interface ApiRequestOptions {
  method?: string
  body?: unknown
  signal?: AbortSignal
}

/**
 * Shared fetch wrapper configured with `credentials: 'include'`
 * so the browser automatically sends and stores HttpOnly JWT cookies.
 */
export async function apiRequest<T = unknown>(
  path: string,
  { method = 'GET', body, signal }: ApiRequestOptions = {},
): Promise<T | null> {
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`
  const headers: Record<string, string> = { Accept: 'application/json' }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  const res = await fetch(url, {
    method,
    credentials: 'include',
    headers,
    signal,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })

  let payload: Record<string, unknown> | null = null
  const contentType = res.headers.get('content-type') ?? ''
  if (contentType.includes('application/json')) {
    payload = await res.json().catch(() => null)
  }

  if (!res.ok) {
    const errInfo = (payload?.error ?? {}) as { message?: string; code?: string; details?: unknown }
    throw new ApiError(
      errInfo.message || `Request failed (${res.status} ${res.statusText})`,
      {
        status: res.status,
        code: errInfo.code || 'API_ERROR',
        details: errInfo.details,
      },
    )
  }

  return payload as T | null
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface SummarizeTaskInput {
  taskId?: string
  title: string
  description: string
  priority?: string
  status?: string
  assignee?: string
  dueDate?: string
  tags?: string[]
}

export async function apiSummarizeTask(taskData: SummarizeTaskInput): Promise<string> {
  const payload = await apiRequest<{ data?: { summary?: string } }>('/ai/summarize', {
    method: 'POST',
    body: taskData,
  })
  return payload?.data?.summary ?? ''
}

export async function apiChat(messages: ChatMessage[]): Promise<ChatMessage> {
  const payload = await apiRequest<{ data?: { message?: ChatMessage } }>('/ai/chat', {
    method: 'POST',
    body: { messages },
  })
  return payload?.data?.message ?? { role: 'assistant', content: '' }
}
