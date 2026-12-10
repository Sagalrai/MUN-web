const configuredApiUrl = String(import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '')

export const API_URL = configuredApiUrl || (
  typeof window !== 'undefined'
    ? ['localhost', '127.0.0.1'].includes(window.location.hostname)
      ? 'http://localhost:5000/api'
      : `${window.location.origin}/api`
    : 'http://localhost:5000/api'
)

export async function api(path, options = {}) {
  const isRegistrationRequest = /^\/registration(\/|$)/.test(path)
    || /^\/payment\/(initiate|verify|upload-proof|status)(\/|$)/.test(path)
  const token = isRegistrationRequest
    ? (localStorage.getItem('qrmun_registration_token') || '')
    : (localStorage.getItem('qrmun_token') || '')
  const conferenceId = localStorage.getItem('qrmun_conference_id')
  const headers = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(conferenceId ? { 'x-conference-id': conferenceId } : {}),
    ...(options.headers || {}),
  }
  if (token) headers.Authorization = `Bearer ${token}`
  const requestPath = `/${String(path).replace(/^\/+/, '')}`
  let response
  try {
    response = await fetch(`${API_URL}${requestPath}`, { ...options, headers })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new Error(`Can't reach the website API at ${API_URL}. Start the backend and check its database connection, then try again.`, { cause: error })
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || 'Something went wrong')
  return data
}
