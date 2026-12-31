const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')
export const TOKEN_KEY = 'resumegap_access_token'

export function apiUrl(path) {
  return `${API_BASE}${path}`
}

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export const authChannel =
  typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel('resumegap-auth')
    : null

export function broadcastAuthChange(type, token, rememberMe) {
  if (authChannel) {
    authChannel.postMessage({ type, token, rememberMe, timestamp: Date.now() })
  }
}

export function getAccessToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY)
}

export function saveSession(session) {
  sessionStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(TOKEN_KEY)
  const storage = session.rememberMe ? localStorage : sessionStorage
  storage.setItem(TOKEN_KEY, session.access_token)
  broadcastAuthChange('LOGIN', session.access_token, session.rememberMe)
}

export function clearSession() {
  sessionStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(TOKEN_KEY)
  broadcastAuthChange('LOGOUT', null)
}

function detailMessage(payload, fallback) {
  const detail = payload?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) return detail.map((item) => item.msg).filter(Boolean).join(' · ') || fallback
  return fallback
}

async function parseResponse(response) {
  if (response.status === 204) return null
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return { detail: text }
  }
}

export async function apiRequest(path, options = {}) {
  const { body, headers: suppliedHeaders, ...rest } = options
  const headers = new Headers(suppliedHeaders || {})
  headers.set('Accept', 'application/json')
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  const token = getAccessToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let response
  try {
    response = await fetch(apiUrl(path), {
      ...rest,
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
      headers,
      credentials: 'include',
    })
  } catch {
    throw new ApiError('서버에 연결할 수 없습니다. 백엔드 서버가 실행 중인지 확인해 주세요.')
  }

  const payload = await parseResponse(response)
  if (!response.ok) {
    throw new ApiError(detailMessage(payload, '요청을 처리하지 못했습니다.'), response.status)
  }
  return payload
}

export async function apiUpload(path, formData, options = {}) {
  const headers = new Headers(options.headers || {})
  headers.set('Accept', 'application/json')
  const token = getAccessToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const controller = new AbortController()
  const timeoutSeconds = path === '/resumes/extract' ? 60 : 20
  const timeoutId = setTimeout(() => controller.abort(), timeoutSeconds * 1000)

  let response
  try {
    response = await fetch(apiUrl(path), {
      ...options,
      method: options.method || 'POST',
      body: formData,
      headers,
      credentials: 'include',
      signal: controller.signal,
    })
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new ApiError(`파일 분석 시간이 초과되었습니다(${timeoutSeconds}초). 백엔드 파싱 로직을 확인해 주세요.`)
    }
    throw new ApiError('서버에 연결할 수 없습니다. 백엔드 서버가 실행 중인지 확인해 주세요.')
  } finally {
    clearTimeout(timeoutId)
  }

  const payload = await parseResponse(response)
  if (!response.ok) throw new ApiError(detailMessage(payload, '요청을 처리하지 못했습니다.'), response.status)
  return payload
}

export async function downloadResume(resumeId, format) {
  const headers = new Headers()
  const token = getAccessToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let response
  try {
    response = await fetch(
      `${API_BASE}/resumes/${encodeURIComponent(resumeId)}/export?format=${encodeURIComponent(format)}`,
      { headers, credentials: 'include' },
    )
  } catch {
    throw new ApiError('서버에 연결할 수 없습니다. 백엔드 서버가 실행 중인지 확인해 주세요.')
  }

  if (!response.ok) {
    const payload = await parseResponse(response)
    throw new ApiError(detailMessage(payload, '이력서를 내보내지 못했습니다.'), response.status)
  }

  const blob = await response.blob()
  const objectUrl = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = objectUrl
  const disposition = response.headers.get('Content-Disposition') || ''
  const encodedName = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
  let fileName = `ResumeGap_Resume.${format}`
  if (encodedName) {
    try {
      fileName = decodeURIComponent(encodedName)
    } catch {
      // Keep the safe fallback filename if the response header is malformed.
    }
  }
  anchor.download = fileName
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
}