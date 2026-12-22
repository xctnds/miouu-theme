export const DEFAULT_SITE_TITLE = 'CF Server Monitor'

export const FRONTEND_WS_TIMEOUT_MINUTES_MAX = 1440

export const TIME = {
  ONLINE_THRESHOLD_MS: 300_000,
  RECONNECT_INITIAL_DELAY_MS: 1_000,
  RECONNECT_MAX_DELAY_MS: 30_000,
  MAX_RECONNECT_ATTEMPTS: 10,
  DASHBOARD_FLUSH_MS: 1_000,
  REQUEST_TIMEOUT_MS: 15_000
}

export const ALLOWED_HISTORY_HOURS = Object.freeze([0.167, 0.5, 1, 6, 12, 24, 48, 96, 168])

export const DEFAULT_HISTORY_HOURS = 0.167

export const PING_THRESHOLDS = {
  GOOD: 80,
  FAIR: 160,
  HIGH: 240
}

export const STORAGE = {
  JWT_TOKEN: 'jwt_token',
  TURNSTILE_TOKEN: 'turnstile_token',
  TURNSTILE_VERIFIED: 'turnstile_verified',
  THEME_PREF: 'miouu_theme_pref',
  LANG_PREF: 'miouu_lang_pref',
  EXCHANGE_RATES: 'miouu_exchange_rates_v1'
}

export const DEFAULT_THEME_OPTIONS = Object.freeze({
  card_columns: 4,
  max_latency_items: 4,
  show_latency_blocks: true,
  latency_threshold_mode: 'regional'
})

export const REPO_URL = 'https://github.com/huilang-me/CF-Server-Monitor/'

export const THEME_NAME = 'miouu-theme'
export const THEME_REPO_URL = 'https://github.com/xctnds/miouu-theme'
