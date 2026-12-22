import { createApp } from 'vue'
import App from './App.vue'
import router from './router/index.js'
import './styles/theme.css'
import { initConfig, getAdminEntryUrl } from './utils/config.js'
import { fetchInitialConfigs, verifyTurnstileWithConfig } from './utils/api.js'
import { setOnTurnstileChallenge, setTurnstileActive } from './utils/http.js'
import { renderTurnstileWidget } from './utils/turnstile.js'
import { initAppState, useAppState } from './composables/useAppState.js'
import { resolveLanguage, translations } from './utils/i18n.js'

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function showStartupError(title, desc = '') {
  const el = document.getElementById('startup-screen')
  if (!el) return
  el.classList.remove('is-hidden')
  el.innerHTML = `
    <div class="startup-card">
      <div class="startup-error">${escapeHtml(title)}</div>
      ${desc ? `<div class="startup-text">${escapeHtml(desc)}</div>` : ''}
    </div>
  `
}

function hideStartupScreen() {
  const el = document.getElementById('startup-screen')
  if (!el) return
  if (el.classList.contains('is-hidden')) {
    el.remove()
    return
  }
  el.classList.add('is-hidden')
  setTimeout(() => el.remove(), 260)
}

async function runStartupTurnstile(siteKey, apiIndex, theme, dict) {
  const el = document.getElementById('startup-screen')
  if (!el) return false
  el.classList.remove('is-hidden')
  el.innerHTML = `
    <div class="startup-card">
      <div style="font-size:15px;font-weight:600;">${escapeHtml(dict.turnstileTitle)}</div>
      <div class="startup-text">${escapeHtml(dict.turnstileDesc)}</div>
      <div id="startup-turnstile-widget" style="min-height:66px;display:flex;align-items:center;justify-content:center;"></div>
    </div>
  `
  const container = document.getElementById('startup-turnstile-widget')
  try {
    await renderTurnstileWidget(container, siteKey, theme)
    const verifyRes = await verifyTurnstileWithConfig(apiIndex)
    if (!verifyRes.verified) {
      showStartupError(dict.turnstileError, verifyRes.error || '')
      return false
    }
    return true
  } catch (err) {
    showStartupError(dict.turnstileError, err?.message || '')
    return false
  }
}

async function bootstrap() {
  initConfig()

  const { config, siteKeyMismatch, corsErrorSites } = await fetchInitialConfigs()
  const lang = resolveLanguage(config.default_language)
  const dict = translations[lang] || translations.zh

  if (config.loadError) {
    const hint = corsErrorSites.length > 0 ? dict.corsHint : ''
    showStartupError(dict.loadError, `${config.loadError}${hint ? ` — ${hint}` : ''}`)
    return
  }

  if (siteKeyMismatch) {
    showStartupError(dict.turnstileMismatch, dict.turnstileMismatchDesc)
    return
  }

  // 根据 /api/config 驱动鉴权与 Turnstile 开关，禁止写死假设
  setTurnstileActive(config.turnstile_enabled === true)
  initAppState(config)

  // 私有站未登录：跳转内置后台登录入口（主题内无登录页）
  if (config.is_public === false && config.authorization !== true) {
    window.location.replace(getAdminEntryUrl())
    return
  }

  // 启用全局 Turnstile 且未缓存验证凭证时，先完成一次验证并复用 turnstile_verified
  if (config.turnstile_enabled === true && config.verified !== true && config.turnstile_site_key) {
    const effectiveTheme = document.documentElement.getAttribute('data-theme') || 'light'
    const ok = await runStartupTurnstile(
      config.turnstile_site_key,
      config.turnstile_api_index || 0,
      effectiveTheme,
      dict
    )
    if (!ok) return
  }

  // 运行期 403 时弹出应用内 Turnstile 重新验证，不触发 location.reload() 循环
  const { openTurnstileModal } = useAppState()
  setOnTurnstileChallenge(() => {
    if (config.turnstile_enabled === true && config.turnstile_site_key) {
      openTurnstileModal({
        siteKey: config.turnstile_site_key,
        apiIndex: config.turnstile_api_index || 0
      })
    }
  })

  const app = createApp(App)
  app.use(router)
  app.mount('#app')
  hideStartupScreen()
}

bootstrap()
