import { computed, reactive, ref } from 'vue'
import { DEFAULT_SITE_TITLE, DEFAULT_THEME_OPTIONS, STORAGE } from '@/utils/constants.js'
import { getInitialDocumentTitle } from '@/utils/config.js'
import { normalizeThemeOptions, saveThemeOptions } from '@/utils/api.js'
import { resolveLanguage, translations } from '@/utils/i18n.js'

const state = reactive({
  initialized: false,
  config: {
    version: '',
    last_workers_version: '',
    last_agent_version: '',
    is_public: true,
    authorization: false,
    turnstile_enabled: false,
    turnstile_login_enabled: false,
    turnstile_site_key: '',
    turnstile_api_index: 0,
    custom_ct_name: '',
    custom_cu_name: '',
    custom_cm_name: '',
    custom_bd_name: '',
    node_1_name: '',
    node_2_name: '',
    node_3_name: '',
    node_4_name: '',
    site_title: '',
    preferred_theme: 'light',
    default_language: 'auto',
    theme_options: { ...DEFAULT_THEME_OPTIONS },
    verified: false,
    frontend_ws_timeout_minutes: 0,
    long_history_points: 120,
    latency_window: { points: 20, hours: 2 },
    loadError: ''
  },
  colorMode: 'light',
  lang: 'zh',
  cardColumns: 4,
  showLatencyBlocks: true,
  maxLatencyItems: 4,
  latencyThresholdMode: 'regional',
  searchQuery: '',
  wsState: 'disconnected', // 'connected' | 'reconnecting' | 'paused' | 'disconnected' | 'error'
  settingsOpen: false
})

const turnstileModal = reactive({
  open: false,
  siteKey: '',
  apiIndex: 0,
  onSuccess: null
})

const systemDarkQuery =
  typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null

const systemPrefersDark = ref(systemDarkQuery ? systemDarkQuery.matches : false)
if (systemDarkQuery) {
  const onMediaChange = (ev) => {
    systemPrefersDark.value = ev.matches
    applyDomTheme()
  }
  if (typeof systemDarkQuery.addEventListener === 'function') {
    systemDarkQuery.addEventListener('change', onMediaChange)
  } else if (typeof systemDarkQuery.addListener === 'function') {
    systemDarkQuery.addListener(onMediaChange)
  }
}

function safeRead(key) {
  try {
    return localStorage.getItem(key) || ''
  } catch {
    return ''
  }
}

function safeWrite(key, val) {
  try {
    localStorage.setItem(key, String(val))
  } catch {
    // ignore
  }
}

function applyDomTheme() {
  if (typeof document === 'undefined') return
  const resolved = state.colorMode === 'auto' ? (systemPrefersDark.value ? 'dark' : 'light') : state.colorMode
  document.documentElement.setAttribute('data-theme', resolved)
  const hasBg = Boolean(document.getElementById('env-bg-style'))
  document.body.classList.toggle('has-custom-bg', hasBg)
}

export function initAppState(config) {
  state.config = { ...state.config, ...(config || {}) }
  const opts = normalizeThemeOptions(state.config.theme_options)
  state.config.theme_options = opts

  // 颜色模式：尊重用户手动覆盖，否则采用后台 preferred_theme（auto/light/dark）
  const savedTheme = safeRead(STORAGE.THEME_PREF)
  if (savedTheme === 'light' || savedTheme === 'dark') {
    state.colorMode = savedTheme
  } else if (state.config.preferred_theme === 'dark') {
    state.colorMode = 'dark'
  } else if (state.config.preferred_theme === 'auto') {
    state.colorMode = 'auto'
  } else {
    state.colorMode = 'light'
  }

  // 语言：尊重用户手动覆盖，否则采用后台 default_language
  const savedLang = safeRead(STORAGE.LANG_PREF)
  if (savedLang === 'zh' || savedLang === 'en') {
    state.lang = savedLang
  } else {
    state.lang = resolveLanguage(state.config.default_language)
  }

  state.cardColumns = [2, 3, 4].includes(opts.card_columns) ? opts.card_columns : 4
  state.showLatencyBlocks = opts.show_latency_blocks !== false
  state.maxLatencyItems = Math.min(4, Math.max(1, Number(opts.max_latency_items) || 4))
  state.latencyThresholdMode = opts.latency_threshold_mode === 'global' ? 'global' : 'regional'
  state.initialized = true

  applyDomTheme()
  if (typeof document !== 'undefined') {
    document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en'
  }
}

export function useAppState() {
  const effectiveTheme = computed(() =>
    state.colorMode === 'auto' ? (systemPrefersDark.value ? 'dark' : 'light') : state.colorMode
  )

  const siteTitle = computed(() => {
    return state.config.site_title || getInitialDocumentTitle() || DEFAULT_SITE_TITLE
  })

  const hasUpgrade = computed(() => {
    const cur = state.config.version
    const latest = state.config.last_workers_version
    return Boolean(state.config.authorization && cur && latest && cur !== latest)
  })

  const t = (key) => {
    const dict = translations[state.lang] || translations.zh
    return dict[key] ?? translations.en[key] ?? key
  }

  const toggleColorMode = () => {
    const next = effectiveTheme.value === 'dark' ? 'light' : 'dark'
    state.colorMode = next
    safeWrite(STORAGE.THEME_PREF, next)
    applyDomTheme()
  }

  const setLanguage = (lang) => {
    const next = lang === 'en' ? 'en' : 'zh'
    state.lang = next
    safeWrite(STORAGE.LANG_PREF, next)
    if (typeof document !== 'undefined') {
      document.documentElement.lang = next === 'zh' ? 'zh-CN' : 'en'
    }
  }

  const setSearchQuery = (q) => {
    state.searchQuery = String(q || '')
  }

  const setWsState = (next) => {
    state.wsState = next || 'disconnected'
  }

  const openSettings = () => {
    state.settingsOpen = true
  }

  const closeSettings = () => {
    state.settingsOpen = false
  }

  const persistThemeOptions = async (patch) => {
    const merged = normalizeThemeOptions({
      ...state.config.theme_options,
      ...patch
    })
    const saved = await saveThemeOptions(merged)
    state.config.theme_options = saved
    state.cardColumns = [2, 3, 4].includes(saved.card_columns) ? saved.card_columns : 4
    state.showLatencyBlocks = saved.show_latency_blocks !== false
    state.maxLatencyItems = Math.min(4, Math.max(1, Number(saved.max_latency_items) || 4))
    state.latencyThresholdMode = saved.latency_threshold_mode === 'global' ? 'global' : 'regional'
    return saved
  }

  const openTurnstileModal = ({ siteKey, apiIndex = 0, onSuccess = null }) => {
    turnstileModal.siteKey = siteKey || state.config.turnstile_site_key
    turnstileModal.apiIndex = apiIndex
    turnstileModal.onSuccess = onSuccess
    turnstileModal.open = true
  }

  const closeTurnstileModal = () => {
    turnstileModal.open = false
    turnstileModal.onSuccess = null
  }

  return {
    state,
    turnstileModal,
    effectiveTheme,
    siteTitle,
    hasUpgrade,
    t,
    toggleColorMode,
    setLanguage,
    setSearchQuery,
    setWsState,
    openSettings,
    closeSettings,
    persistThemeOptions,
    openTurnstileModal,
    closeTurnstileModal
  }
}
