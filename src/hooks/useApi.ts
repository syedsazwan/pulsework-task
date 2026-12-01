import { useEffect, useState } from 'react'

const DEFAULT_TIMEOUT_MS = 10_000

function isSafeHttpUrl(rawUrl: string): boolean {
  if (!rawUrl.trim()) return false
  try {
    const parsed = new URL(rawUrl)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

interface UseApiOptions {
  timeoutMs?: number
}

interface UseApiResult<T> {
  data: T | null
  loading: boolean
  error: string | null
}

export function useApi<T = unknown>(
  url: string | null | undefined,
  { timeoutMs = DEFAULT_TIMEOUT_MS }: UseApiOptions = {},
): UseApiResult<T> {
  const [data, setData]       = useState<T | null>(null)
  const [loading, setLoading] = useState<boolean>(Boolean(url))
  const [error, setError]     = useState<string | null>(null)

  useEffect(() => {
    if (!url) {
      setData(null)
      setError(null)
      setLoading(false)
      return
    }

    if (!isSafeHttpUrl(url)) {
      setData(null)
      setError('Invalid or unsupported API URL')
      setLoading(false)
      return
    }

    const controller = new AbortController()
    let timedOut = false
    const timeoutId = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, timeoutMs)

    setLoading(true)
    setError(null)

    fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`API error: ${res.status} ${res.statusText}`)
        }
        const contentType = res.headers.get('content-type') ?? ''
        if (contentType && !contentType.includes('application/json')) {
          throw new Error('Unexpected non-JSON response from API')
        }
        return res.json() as Promise<T>
      })
      .then((json) => {
        if (!controller.signal.aborted) {
          setData(json)
        }
      })
      .catch((err: unknown) => {
        if (timedOut) {
          setError('Request timed out. Please try again.')
        } else if (err instanceof Error && err.name !== 'AbortError' && !controller.signal.aborted) {
          setError(err.message || 'Failed to fetch data')
        }
      })
      .finally(() => {
        clearTimeout(timeoutId)
        if (!controller.signal.aborted || timedOut) {
          setLoading(false)
        }
      })

    return () => {
      clearTimeout(timeoutId)
      controller.abort()
    }
  }, [url, timeoutMs])

  return { data, loading, error }
}
