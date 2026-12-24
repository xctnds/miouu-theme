import {
  ALLOWED_HISTORY_HOURS,
  DEFAULT_HISTORY_HOURS,
  DEFAULT_THEME_OPTIONS,
  FRONTEND_WS_TIMEOUT_MINUTES_MAX,
  STORAGE,
  TIME
} from './constants.js'
import { getApiBases, getWsBaseByIndex, hasMultipleApiBases, isSameOriginBase } from './config.js'
import { clearTurnstileStorage, getJwtToken, http } from './http.js'
import { isTurnstileValueEnabled } from './turnstile.js'
import { normalizeTimestamp } from './format.js'

function normalizeTimeoutMinutes(value) {
  const num = Number(value)
  if (!Number.isInteger(num) || num < 0 || num > FRONTEND_WS_TIMEOUT_MINUTES_MAX) {
    return 0
  }
  return num
}

export function normalizeThemeOptions(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_THEME_OPTIONS }
  }
  const rawCardCols = Number(raw.card_columns ?? raw.columns)
  const cardCols = [2, 3, 4].includes(rawCardCols) ? rawCardCols : DEFAULT_THEME_OPTIONS.card_columns
  const rawMaxItems = Number(raw.max_latency_items)
  const maxItems =
    Number.isInteger(rawMaxItems) && rawMaxItems >= 1 && rawMaxItems <= 4
      ? rawMaxItems
      : DEFAULT_THEME_OPTIONS.max_latency_items
  const showBlocks =
    typeof raw.show_latency_blocks === 'boolean'
      ? raw.show_latency_blocks
      : raw.show_sparkline !== false
  const thresholdMode = raw.latency_threshold_mode === 'global' ? 'global' : 'regional'

  return {
    ...raw,
    card_columns: cardCols,
    max_latency_items: maxItems,
    show_latency_blocks: showBlocks,
    latency_threshold_mode: thresholdMode
  }
}

function normalizeConfigPayload(data, extra = {}) {
  const prefTheme = String(data?.preferred_theme || 'auto').toLowerCase()
  const preferredTheme = ['light', 'dark', 'auto'].includes(prefTheme) ? prefTheme : 'auto'
  const rawLang = String(data?.default_language || 'auto').toLowerCase()
  const defaultLanguage = ['zh', 'en', 'auto'].includes(rawLang)
    ? rawLang
    : rawLang.startsWith('zh')
      ? 'zh'
      : 'auto'

  return {
    version: String(data?.version || ''),
    last_workers_version: String(data?.last_workers_version || ''),
    last_agent_version: String(data?.last_agent_version || ''),
    is_public: data?.is_public !== false,
    authorization: data?.authorization === true,
    turnstile_enabled: isTurnstileValueEnabled(data?.turnstile_enabled),
    turnstile_login_enabled: isTurnstileValueEnabled(data?.turnstile_login_enabled),
    turnstile_site_key: String(data?.turnstile_site_key || '').trim(),
    custom_ct_name: String(data?.custom_ct_name || '').trim(),
    custom_cu_name: String(data?.custom_cu_name || '').trim(),
    custom_cm_name: String(data?.custom_cm_name || '').trim(),
    custom_bd_name: String(data?.custom_bd_name || '').trim(),
    node_1_name: String(data?.node_1_name || '').trim(),
    node_2_name: String(data?.node_2_name || '').trim(),
    node_3_name: String(data?.node_3_name || '').trim(),
    node_4_name: String(data?.node_4_name || '').trim(),
    site_title: String(data?.site_title || '').trim(),
    preferred_theme: preferredTheme,
    default_language: defaultLanguage,
    theme_options: normalizeThemeOptions(data?.theme_options),
    verified: data?.verified === true,
    frontend_ws_timeout_minutes: normalizeTimeoutMinutes(data?.frontend_ws_timeout_minutes),
    long_history_points: Number(data?.long_history_points) || 120,
    latency_window: data?.latency_window || { points: 20, hours: 2 },
    turnstile_api_index: extra.turnstile_api_index ?? 0,
    loadError: extra.loadError || ''
  }
}

export async function fetchInitialConfigs() {
  const hasVerifiedCache = (() => {
    try {
      return Boolean(localStorage.getItem(STORAGE.TURNSTILE_VERIFIED))
    } catch {
      return false
    }
  })()

  const requestOpts = {
    includeAuth: true,
    includeTurnstile: hasVerifiedCache,
    includeTurnstileVerified: hasVerifiedCache,
    forceTurnstile: hasVerifiedCache,
    autoRedirect: false,
    notifyTurnstile403: false,
    timeoutMs: TIME.REQUEST_TIMEOUT_MS
  }

  let results = await http.getAll('/api/config', requestOpts)

  if (results.some((r) => r.status === 403 || r.timeout)) {
    clearTurnstileStorage()
    results = await http.getAll('/api/config', {
      includeAuth: true,
      includeTurnstile: false,
      includeTurnstileVerified: false,
      autoRedirect: false,
      notifyTurnstile403: false,
      timeoutMs: TIME.REQUEST_TIMEOUT_MS
    })
  }

  const valid = results.filter((r) => !r.error && r.data && typeof r.data === 'object')
  if (valid.length === 0) {
    const firstErr = results[0]
    return {
      config: normalizeConfigPayload({}, { loadError: firstErr?.error || 'Failed to load /api/config' }),
      siteKeyMismatch: false,
      corsErrorSites: results.filter((r) => r.corsError).map((r) => r.baseUrl),
      failedSites: results.filter((r) => r.error).map((r) => ({ baseUrl: r.baseUrl, error: r.error }))
    }
  }

  const turnstileSites = valid.filter((r) => isTurnstileValueEnabled(r.data.turnstile_enabled))
  const uniqueKeys = [...new Set(turnstileSites.map((r) => String(r.data.turnstile_site_key || '').trim()).filter(Boolean))]
  const siteKeyMismatch =
    turnstileSites.length > 1 && (turnstileSites.some((r) => !String(r.data.turnstile_site_key || '').trim()) || uniqueKeys.length > 1)

  const primary = valid[0]
  const privateSites = valid.filter((r) => r.data.is_public === false)
  const hasUnauthorizedPrivate = privateSites.some((r) => r.data.authorization !== true)
  const sharedTurnstileSite = turnstileSites[0] || null

  const mergedConfig = normalizeConfigPayload(primary.data, {
    turnstile_api_index: sharedTurnstileSite?.apiIndex ?? 0
  })

  if (hasMultipleApiBases()) {
    mergedConfig.is_public = privateSites.length === 0
    mergedConfig.authorization = !hasUnauthorizedPrivate
    if (sharedTurnstileSite) {
      mergedConfig.turnstile_enabled = true
      mergedConfig.turnstile_site_key = String(sharedTurnstileSite.data.turnstile_site_key || '').trim()
      mergedConfig.verified = turnstileSites.every((s) => s.data.verified === true)
    }
  }

  return {
    config: mergedConfig,
    siteKeyMismatch,
    corsErrorSites: results.filter((r) => r.corsError).map((r) => r.baseUrl),
    failedSites: results.filter((r) => r.error).map((r) => ({ baseUrl: r.baseUrl, error: r.error }))
  }
}

export async function verifyTurnstileWithConfig(apiIndex = 0) {
  const result = await http.getByIndex('/api/config', apiIndex, {
    includeAuth: true,
    includeTurnstile: true,
    includeTurnstileVerified: false,
    forceTurnstile: true,
    autoRedirect: false,
    notifyTurnstile403: false,
    timeoutMs: TIME.REQUEST_TIMEOUT_MS
  })
  if (result.error) {
    return { verified: false, error: result.error }
  }
  return { verified: result.data?.verified === true, data: result.data }
}

export async function saveThemeOptions(themeOptions) {
  if (!themeOptions || typeof themeOptions !== 'object' || Array.isArray(themeOptions)) {
    throw new Error('invalidThemeOptionsFormat')
  }
  const result = await http.postByIndex(
    '/api/theme_options',
    { theme_options: themeOptions },
    0,
    {
      includeAuth: true,
      includeTurnstile: true,
      autoRedirect: false,
      timeoutMs: TIME.REQUEST_TIMEOUT_MS
    }
  )
  if (result.error) {
    const err = new Error(result.error)
    err.status = result.status
    err.code = result.code
    throw err
  }
  return normalizeThemeOptions(result.data?.theme_options ?? themeOptions)
}

export async function fetchServersAll() {
  const results = await http.getAll('/api/servers', {
    includeAuth: true,
    includeTurnstile: true,
    autoRedirect: true,
    timeoutMs: TIME.REQUEST_TIMEOUT_MS
  })

  const servers = []
  const serversByApi = {}
  const stats = {
    total: 0,
    online: 0,
    offline: 0,
    globalSpeedIn: 0,
    globalSpeedOut: 0,
    globalNetRx: 0,
    globalNetTx: 0
  }
  const regionStats = {}
  const sysConfig = {
    show_price: true,
    show_expire: true,
    show_tf: true,
    show_three_net_details: false
  }
  const corsErrorSites = []
  const failedSites = []

  let hasSuccess = false
  for (const res of results) {
    if (res.corsError) corsErrorSites.push(res.baseUrl)
    if (res.error || !res.data) {
      failedSites.push({ baseUrl: res.baseUrl, error: res.error || 'Empty response', status: res.status })
      continue
    }
    hasSuccess = true
    const list = Array.isArray(res.data.servers) ? res.data.servers : []
    serversByApi[res.apiIndex] = []
    for (const s of list) {
      if (!s || !s.id) continue
      servers.push({
        ...s,
        apiIndex: res.apiIndex,
        source: res.baseUrl
      })
      serversByApi[res.apiIndex].push(s.id)
    }

    if (res.data.stats) {
      stats.total += Number(res.data.stats.total) || 0
      stats.online += Number(res.data.stats.online) || 0
      stats.offline += Number(res.data.stats.offline) || 0
      stats.globalSpeedIn += Number(res.data.stats.globalSpeedIn) || 0
      stats.globalSpeedOut += Number(res.data.stats.globalSpeedOut) || 0
      stats.globalNetRx += Number(res.data.stats.globalNetRx) || 0
      stats.globalNetTx += Number(res.data.stats.globalNetTx) || 0
    }

    if (res.data.regionStats && typeof res.data.regionStats === 'object') {
      for (const [region, count] of Object.entries(res.data.regionStats)) {
        regionStats[region] = (regionStats[region] || 0) + (Number(count) || 0)
      }
    }

    if (res.data.sysConfig && typeof res.data.sysConfig === 'object') {
      if (res.data.sysConfig.show_price !== undefined) sysConfig.show_price = res.data.sysConfig.show_price
      if (res.data.sysConfig.show_expire !== undefined) sysConfig.show_expire = res.data.sysConfig.show_expire
      if (res.data.sysConfig.show_tf !== undefined) sysConfig.show_tf = res.data.sysConfig.show_tf
      if (res.data.sysConfig.show_three_net_details !== undefined) {
        sysConfig.show_three_net_details =
          sysConfig.show_three_net_details || res.data.sysConfig.show_three_net_details === true
      }
    }
  }

  return {
    servers,
    serversByApi,
    stats,
    regionStats,
    sysConfig,
    hasSuccess,
    corsErrorSites,
    failedSites
  }
}

export async function fetchServerDetail(id, apiIndex = 0) {
  const result = await http.getByIndex(`/api/server?id=${encodeURIComponent(id)}`, apiIndex, {
    includeAuth: true,
    includeTurnstile: true,
    autoRedirect: true,
    timeoutMs: TIME.REQUEST_TIMEOUT_MS
  })
  if (result.error) {
    const err = new Error(result.error)
    err.status = result.status
    err.code = result.code
    err.corsError = result.corsError
    throw err
  }
  return result.data
}

export async function fetchServerHistory(id, hours = DEFAULT_HISTORY_HOURS, apiIndex = 0) {
  const validHours = ALLOWED_HISTORY_HOURS.includes(Number(hours)) ? Number(hours) : DEFAULT_HISTORY_HOURS
  const result = await http.getByIndex(
    `/api/history/all?id=${encodeURIComponent(id)}&hours=${validHours}`,
    apiIndex,
    {
      includeAuth: true,
      includeTurnstile: true,
      autoRedirect: false
    }
  )
  if (result.error) {
    const err = new Error(result.message || result.error)
    err.status = result.status
    err.code = result.code
    throw err
  }
  return Array.isArray(result.data) ? result.data : []
}

export function createLiveSocket({
  subscribe = 'all',
  apiIndex = 0,
  serverIds = [],
  timeoutMinutes = 0,
  onBatchSamples,
  onStatus,
  onTimeout
} = {}) {
  const scope = String(subscribe || 'all').trim().toLowerCase() || 'all'
  const isAllScope = scope === 'all'
  const safeTimeoutMinutes = normalizeTimeoutMinutes(timeoutMinutes)
  const lifetimeMs = safeTimeoutMinutes * 60 * 1000
  const PING_INTERVAL_MS = 30_000

  let ws = null
  let manualClose = false
  let timedOut = false
  let reconnectTimer = null
  let lifetimeTimer = null
  let pingTimer = null
  let reconnectAttempts = 0
  let reconnectDelay = TIME.RECONNECT_INITIAL_DELAY_MS

  const emitStatus = (state, reason = '') => {
    if (typeof onStatus === 'function') {
      onStatus({ state, reason, apiIndex })
    }
  }

  const clearTimers = () => {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
    if (lifetimeTimer) {
      clearTimeout(lifetimeTimer)
      lifetimeTimer = null
    }
    if (pingTimer) {
      clearInterval(pingTimer)
      pingTimer = null
    }
  }

  const scheduleReconnect = () => {
    if (manualClose || timedOut || reconnectTimer) return
    if (reconnectAttempts >= TIME.MAX_RECONNECT_ATTEMPTS) {
      emitStatus('error', 'max_retries')
      return
    }
    const delay = reconnectDelay
    reconnectAttempts += 1
    reconnectDelay = Math.min(reconnectDelay * 2, TIME.RECONNECT_MAX_DELAY_MS)
    emitStatus('reconnecting', `retry_${reconnectAttempts}`)
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      connect()
    }, delay)
  }

  const connect = () => {
    if (manualClose || timedOut) return
    const wsBase = getWsBaseByIndex(apiIndex)
    const apiBase = getApiBases()[apiIndex] || getApiBases()[0]
    let url
    try {
      url = new URL(`${wsBase}/api/ws`)
      url.searchParams.set('subscribe', scope)
      const token = getJwtToken()
      if (token && !isSameOriginBase(apiBase)) {
        url.searchParams.set('token', token)
      }
    } catch {
      emitStatus('error', 'invalid_url')
      return
    }

    let socket
    try {
      socket = new WebSocket(url.toString())
      ws = socket
    } catch {
      emitStatus('error', 'unsupported')
      return
    }

    socket.addEventListener('open', () => {
      if (socket !== ws || manualClose || timedOut) {
        try {
          socket.close()
        } catch {
          // ignore
        }
        return
      }
      reconnectAttempts = 0
      reconnectDelay = TIME.RECONNECT_INITIAL_DELAY_MS

      // 无论 subscribe=all 还是单节点 subscribe=<serverId>，都必须在 open 后发送 subscribe 消息；
      // CFSM 上游 Durable Object 仅在收到该消息后才会触发 _hintAgentRealtimeIntervals() 唤醒 Agent 切回高频实时上报
      try {
        socket.send(
          JSON.stringify({
            type: 'subscribe',
            scope,
            ids: isAllScope && Array.isArray(serverIds) ? serverIds.slice(0, 500) : []
          })
        )
      } catch {
        // ignore send errors
      }

      // 精确发送 {"type":"ping"} 匹配 CFSM DO 的 setWebSocketAutoResponse（不唤醒 DO，零额外计费）
      if (pingTimer) clearInterval(pingTimer)
      pingTimer = setInterval(() => {
        if (socket !== ws || manualClose || timedOut) {
          clearInterval(pingTimer)
          pingTimer = null
          return
        }
        try {
          if (socket.readyState === 1) {
            socket.send('{"type":"ping"}')
          }
        } catch {
          // ignore
        }
      }, PING_INTERVAL_MS)

      emitStatus('connected', '')

      if (lifetimeMs > 0) {
        if (lifetimeTimer) clearTimeout(lifetimeTimer)
        lifetimeTimer = setTimeout(() => {
          if (socket !== ws) return
          timedOut = true
          manualClose = true
          clearTimers()
          try {
            socket.close(1000, 'connection lifetime exceeded')
          } catch {
            // ignore
          }
          ws = null
          emitStatus('paused', 'timeout')
          if (typeof onTimeout === 'function') {
            onTimeout({ durationMs: lifetimeMs, apiIndex })
          }
        }, lifetimeMs)
      }
    })

    socket.addEventListener('message', (event) => {
      if (socket !== ws) return
      let msg
      try {
        msg = typeof event.data === 'string' ? JSON.parse(event.data) : null
      } catch {
        return
      }
      if (!msg || msg.type !== 'batchUpdate' || !Array.isArray(msg.updates)) return
      if (typeof onBatchSamples !== 'function') return

      const extracted = []
      const now = Date.now()
      for (const update of msg.updates) {
        if (!update?.serverId || !Array.isArray(update.samples)) continue
        const ordered = update.samples
          .map((sample) => {
            if (!sample || typeof sample !== 'object') return null
            const data = sample.data || sample.payload || sample.metrics
            if (!data || typeof data !== 'object') return null
            const ts = normalizeTimestamp(sample.ts || sample.timestamp || data.last_updated || msg.ts, now)
            return { ts, data }
          })
          .filter(Boolean)
          .sort((a, b) => a.ts - b.ts)

        if (ordered.length > 0) {
          extracted.push({ serverId: update.serverId, samples: ordered, receiveTs: now })
        }
      }

      if (extracted.length > 0) {
        onBatchSamples(extracted)
      }
    })

    socket.addEventListener('close', (event) => {
      if (socket !== ws) return
      ws = null
      if (lifetimeTimer) {
        clearTimeout(lifetimeTimer)
        lifetimeTimer = null
      }
      if (pingTimer) {
        clearInterval(pingTimer)
        pingTimer = null
      }
      if (!timedOut) {
        emitStatus('disconnected', event.reason || '')
        scheduleReconnect()
      }
    })

    socket.addEventListener('error', () => {
      if (socket !== ws) return
      emitStatus('error', 'socket_error')
      try {
        socket.close()
      } catch {
        // ignore
      }
    })
  }

  connect()

  return {
    close() {
      manualClose = true
      clearTimers()
      if (ws) {
        try {
          ws.close(1000, 'closed')
        } catch {
          // ignore
        }
        ws = null
      }
      emitStatus('disconnected', 'manual')
    },
    reconnect() {
      manualClose = false
      timedOut = false
      reconnectAttempts = 0
      reconnectDelay = TIME.RECONNECT_INITIAL_DELAY_MS
      clearTimers()
      if (ws) {
        try {
          ws.close()
        } catch {
          // ignore
        }
        ws = null
      }
      emitStatus('reconnecting', 'resume')
      connect()
    },
    get isTimedOut() {
      return timedOut
    }
  }
}
