import { getAdminEntryUrl, getApiBaseByIndex, getApiBases } from './config.js'
import { STORAGE } from './constants.js'

const DEFAULT_ERROR_MESSAGES = {
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  500: 'Internal Server Error'
}

let turnstileActive = false
let onTurnstileChallenge = null
let challengeInFlight = false

export function setTurnstileActive(enabled) {
  turnstileActive = enabled === true
}

export function setOnTurnstileChallenge(handler) {
  onTurnstileChallenge = typeof handler === 'function' ? handler : null
}

function safeGetStorage(key) {
  try {
    return localStorage.getItem(key) || ''
  } catch {
    return ''
  }
}

function safeSetStorage(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

function safeRemoveStorage(key) {
  try {
    localStorage.removeItem(key)
  } catch {
    // ignore
  }
}

export function isAdminLoggedIn() {
  return Boolean(safeGetStorage(STORAGE.JWT_TOKEN))
}

export function clearTurnstileStorage() {
  safeRemoveStorage(STORAGE.TURNSTILE_TOKEN)
  safeRemoveStorage(STORAGE.TURNSTILE_VERIFIED)
}

export function getJwtToken() {
  return safeGetStorage(STORAGE.JWT_TOKEN)
}

function redirectToAdminLogin() {
  if (typeof window === 'undefined') return
  window.location.assign(getAdminEntryUrl())
}

function buildHeaders({
  includeAuth = true,
  includeTurnstile = true,
  includeTurnstileVerified = true,
  forceTurnstile = false,
  hasJsonBody = false
} = {}) {
  const headers = {}
  if (hasJsonBody) {
    headers['Content-Type'] = 'application/json'
  }

  if (includeAuth) {
    const token = safeGetStorage(STORAGE.JWT_TOKEN)
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }
  }

  const allowTurnstile = forceTurnstile || turnstileActive
  if (allowTurnstile && includeTurnstile) {
    const verified = safeGetStorage(STORAGE.TURNSTILE_VERIFIED)
    const token = safeGetStorage(STORAGE.TURNSTILE_TOKEN)
    if (includeTurnstileVerified && verified) {
      headers['X-Turnstile-Verified'] = verified
    } else if (token) {
      headers['X-Turnstile-Token'] = token
    }
  }

  return headers
}

async function handleResponse(res, options = {}) {
  const { autoRedirect = true, notifyTurnstile403 = true, baseUrl = '' } = options

  if (res.status === 401) {
    safeRemoveStorage(STORAGE.JWT_TOKEN)
    if (autoRedirect) {
      redirectToAdminLogin()
    }
    return { error: DEFAULT_ERROR_MESSAGES[401], status: 401, code: 401, baseUrl }
  }

  if (res.status === 403) {
    clearTurnstileStorage()
    if (notifyTurnstile403 && turnstileActive && onTurnstileChallenge && !challengeInFlight) {
      challengeInFlight = true
      Promise.resolve(onTurnstileChallenge({ baseUrl })).finally(() => {
        challengeInFlight = false
      })
    }
    return { error: DEFAULT_ERROR_MESSAGES[403], status: 403, code: 403, baseUrl }
  }

  if (!res.ok) {
    let errorMessage = DEFAULT_ERROR_MESSAGES[res.status] || `HTTP ${res.status}`
    let errorCode = res.status
    let messageKey = null
    try {
      const payload = await res.json()
      if (payload?.message) messageKey = payload.message
      if (payload?.error) errorMessage = payload.error
      if (payload?.code !== undefined) errorCode = payload.code
    } catch {
      // ignore non-JSON error bodies
    }
    return { error: errorMessage, message: messageKey, code: errorCode, status: res.status, baseUrl }
  }

  try {
    const data = await res.json()
    if (data && typeof data === 'object' && data.turnstile_verified) {
      safeSetStorage(STORAGE.TURNSTILE_VERIFIED, String(data.turnstile_verified))
      safeRemoveStorage(STORAGE.TURNSTILE_TOKEN)
    }
    return { data, status: res.status, baseUrl }
  } catch {
    return { data: null, status: res.status, baseUrl }
  }
}

async function fetchWithTimeout(url, init, timeoutMs) {
  if (!timeoutMs) return fetch(url, init)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

async function request(method, path, body = null, options = {}) {
  const {
    baseUrl = getApiBaseByIndex(0),
    includeAuth = true,
    includeTurnstile = true,
    includeTurnstileVerified = true,
    forceTurnstile = false,
    autoRedirect = true,
    notifyTurnstile403 = true,
    timeoutMs = null
  } = options

  const hasJsonBody = body !== null && body !== undefined
  const headers = buildHeaders({
    includeAuth,
    includeTurnstile,
    includeTurnstileVerified,
    forceTurnstile,
    hasJsonBody
  })

  try {
    const res = await fetchWithTimeout(
      `${baseUrl}${path}`,
      {
        method,
        headers,
        body: hasJsonBody ? JSON.stringify(body) : undefined,
        credentials: 'include'
      },
      timeoutMs
    )
    return await handleResponse(res, { autoRedirect, notifyTurnstile403, baseUrl })
  } catch (err) {
    if (err?.name === 'AbortError') {
      return { error: 'Request timeout', status: 0, timeout: true, baseUrl }
    }
    const msg = err?.message || 'Network error'
    const corsError = /failed to fetch|networkerror|cors/i.test(msg)
    return { error: msg, status: 0, corsError, baseUrl }
  }
}

export const http = {
  getByIndex(path, apiIndex = 0, options = {}) {
    return request('GET', path, null, { ...options, baseUrl: getApiBaseByIndex(apiIndex) })
  },

  postByIndex(path, body = {}, apiIndex = 0, options = {}) {
    return request('POST', path, body, { ...options, baseUrl: getApiBaseByIndex(apiIndex) })
  },

  async getAll(path, options = {}) {
    const bases = getApiBases()
    const tasks = bases.map((baseUrl, index) =>
      request('GET', path, null, { ...options, baseUrl }).then((result) => ({
        ...result,
        apiIndex: index,
        baseUrl
      }))
    )
    return Promise.all(tasks)
  }
}
