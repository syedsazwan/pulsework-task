import axios from 'axios'
import { API_BASE_URL } from '@/lib/apiClient'

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 10_000,
  headers: { 'Content-Type': 'application/json' },
})

// Attach auth token from sessionStorage — never from env vars or source code
apiClient.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('auth_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Normalise errors — never leak raw server responses to the UI
apiClient.interceptors.response.use(
  (res) => res,
  (err) => {
    if (axios.isAxiosError(err)) {
      const status = err.response?.status ?? 0
      const message =
        status === 401 ? 'Unauthorised — please sign in again.'
        : status === 403 ? 'You do not have permission to perform this action.'
        : status >= 500 ? 'A server error occurred. Please try again later.'
        : err.message
      return Promise.reject(new Error(message))
    }
    return Promise.reject(err)
  },
)

export default apiClient
