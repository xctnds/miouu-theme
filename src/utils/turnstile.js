import { STORAGE } from './constants.js'
import { clearTurnstileStorage } from './http.js'

const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js'

let scriptPromise = null

export function isTurnstileValueEnabled(value) {
  return value === true || value === 'true'
}

function setTurnstileToken(token) {
  if (!token) return
  try {
    localStorage.setItem(STORAGE.TURNSTILE_TOKEN, String(token))
  } catch {
    // ignore
  }
}

function clearTurnstileCache() {
  clearTurnstileStorage()
}

function loadTurnstileScript() {
  if (typeof window !== 'undefined' && window.turnstile) {
    return Promise.resolve()
  }
  if (scriptPromise) return scriptPromise

  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = TURNSTILE_SCRIPT_SRC
    script.async = true
    script.onload = () => resolve()
    script.onerror = (err) => {
      scriptPromise = null
      reject(err)
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

export async function renderTurnstileWidget(containerEl, siteKey, theme = 'light') {
  await loadTurnstileScript()
  return new Promise((resolve, reject) => {
    if (!containerEl || !window.turnstile) {
      reject(new Error('Turnstile widget unavailable'))
      return
    }
    containerEl.innerHTML = ''
    try {
      window.turnstile.render(containerEl, {
        sitekey: siteKey,
        theme: theme === 'dark' ? 'dark' : 'light',
        callback: (token) => {
          setTurnstileToken(token)
          resolve(token)
        },
        'error-callback': (err) => {
          clearTurnstileCache()
          reject(err || new Error('Turnstile verification failed'))
        },
        'expired-callback': () => {
          clearTurnstileCache()
        }
      })
    } catch (err) {
      reject(err)
    }
  })
}
