import { STORAGE } from './constants.js'
import { addMonths, CYCLE_MAP, getExpireInfo } from './format.js'

const FRANKFURTER_URL = 'https://api.frankfurter.dev/v1/latest?base=CNY'
const ER_API_URL = 'https://open.er-api.com/v6/latest/CNY'
const RATE_CACHE_TTL_MS = 6 * 3600 * 1000
const RATE_TIMEOUT_MS = 8_000

// 以 1 CNY = rate 外币为统一口径，作为首帧即时计算与断网兜底
const FALLBACK_RATES = Object.freeze({
  CNY: 1,
  USD: 0.145,
  EUR: 0.134,
  GBP: 0.114,
  HKD: 1.13,
  TWD: 4.55,
  JPY: 21.8,
  KRW: 198,
  SGD: 0.193,
  CAD: 0.2,
  AUD: 0.22,
  CHF: 0.128,
  RUB: 13.5,
  TRY: 5.2
})

const CURRENCY_PATTERNS = [
  [/JP¥|\bJPY\b|円|日元/i, 'JPY'],
  [/CN¥|\b(?:CNY|RMB)\b|元|¥|￥/i, 'CNY'],
  [/HK\$|\bHKD\b|港币/i, 'HKD'],
  [/NT\$|\bTWD\b|台币/i, 'TWD'],
  [/SG\$|S\$|\bSGD\b/i, 'SGD'],
  [/CA\$|C\$|\bCAD\b/i, 'CAD'],
  [/AU\$|A\$|\bAUD\b/i, 'AUD'],
  [/US\$|\bUSD\b|美元|\$/i, 'USD'],
  [/\bEUR\b|欧元|€/i, 'EUR'],
  [/\bGBP\b|英镑|£/i, 'GBP'],
  [/\bKRW\b|₩/i, 'KRW'],
  [/\bRUB\b|₽/i, 'RUB'],
  [/\bTRY\b|₺/i, 'TRY']
]

let memoryRateState = null

function createFallbackState() {
  return {
    rates: { ...FALLBACK_RATES },
    date: '',
    fetchedAt: 0,
    source: 'fallback',
    erApiChecked: false
  }
}

function readCachedRates() {
  try {
    const raw = localStorage.getItem(STORAGE.EXCHANGE_RATES)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || !parsed.rates || typeof parsed.rates !== 'object') {
      return null
    }
    return {
      rates: { ...FALLBACK_RATES, ...parsed.rates, CNY: 1 },
      date: String(parsed.date || ''),
      fetchedAt: Number(parsed.fetchedAt) || 0,
      source: String(parsed.source || 'frankfurter'),
      erApiChecked: parsed.erApiChecked === true
    }
  } catch {
    return null
  }
}

function writeCachedRates(nextState) {
  memoryRateState = nextState
  try {
    localStorage.setItem(STORAGE.EXCHANGE_RATES, JSON.stringify(nextState))
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

async function fetchJsonWithTimeout(url) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), RATE_TIMEOUT_MS)
  try {
    const res = await fetch(url, { signal: controller.signal })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

function toUtcMs(dateStr) {
  const parts = String(dateStr || '').split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return NaN
  return Date.UTC(parts[0], parts[1] - 1, parts[2])
}

function extractPriceNumber(server) {
  const raw = server?.price
  if (raw === null || raw === undefined) return NaN
  const trimmed = String(raw).trim()
  if (!trimmed || trimmed === '0' || trimmed === '-1') return NaN
  const match = trimmed.replace(/,/g, '').match(/-?[\d.]+/)
  if (!match) return NaN
  const num = Number.parseFloat(match[0])
  if (!Number.isFinite(num) || num <= 0) return NaN
  return num
}

function resolveCurrencyCode(server) {
  const candidates = [String(server?.currency || '').trim(), String(server?.price || '').trim()]
  for (const text of candidates) {
    if (!text) continue
    for (const [pattern, code] of CURRENCY_PATTERNS) {
      if (pattern.test(text)) return code
    }
    const upper = text.toUpperCase()
    if (/^[A-Z]{3}$/.test(upper)) return upper
  }
  return 'USD'
}

export function getInitialExchangeRates() {
  if (memoryRateState) return memoryRateState
  const cached = readCachedRates()
  if (cached) {
    memoryRateState = cached
    return cached
  }
  return createFallbackState()
}

export async function fetchExchangeRates(neededCurrencies = []) {
  const now = Date.now()
  const cached = memoryRateState || readCachedRates()
  const normalizedNeeded = [...new Set(neededCurrencies.map((c) => String(c || '').toUpperCase()).filter(Boolean))]
  const isFresh = cached && cached.source !== 'fallback' && now - cached.fetchedAt < RATE_CACHE_TTL_MS

  if (isFresh) {
    const missing = normalizedNeeded.filter((code) => !(Number(cached.rates[code]) > 0))
    if (missing.length === 0 || cached.erApiChecked) {
      memoryRateState = cached
      return cached
    }
    const erData = await fetchJsonWithTimeout(ER_API_URL)
    if (erData && erData.rates && typeof erData.rates === 'object') {
      const merged = {
        ...cached,
        rates: { ...FALLBACK_RATES, ...erData.rates, ...cached.rates, CNY: 1 },
        erApiChecked: true
      }
      writeCachedRates(merged)
      return merged
    }
    return cached
  }

  let nextState = null
  let frankfurterRates = null
  const primary = await fetchJsonWithTimeout(FRANKFURTER_URL)
  if (primary && primary.rates && typeof primary.rates === 'object') {
    frankfurterRates = primary.rates
    nextState = {
      rates: { ...FALLBACK_RATES, ...primary.rates, CNY: 1 },
      date: String(primary.date || new Date(now).toISOString().slice(0, 10)),
      fetchedAt: now,
      source: 'frankfurter',
      erApiChecked: false
    }
  }

  const missingInPrimary =
    frankfurterRates !== null &&
    normalizedNeeded.some((code) => code !== 'CNY' && !(Number(frankfurterRates[code]) > 0))

  if (!nextState || missingInPrimary) {
    const backup = await fetchJsonWithTimeout(ER_API_URL)
    if (backup && backup.rates && typeof backup.rates === 'object') {
      const backupDate = backup.time_last_update_utc
        ? new Date(backup.time_last_update_utc).toISOString().slice(0, 10)
        : new Date(now).toISOString().slice(0, 10)
      if (nextState) {
        nextState = {
          ...nextState,
          rates: { ...FALLBACK_RATES, ...backup.rates, ...frankfurterRates, CNY: 1 },
          erApiChecked: true
        }
      } else {
        nextState = {
          rates: { ...FALLBACK_RATES, ...backup.rates, CNY: 1 },
          date: backupDate,
          fetchedAt: now,
          source: 'er-api',
          erApiChecked: true
        }
      }
    }
  }

  if (nextState) {
    writeCachedRates(nextState)
    return nextState
  }

  return cached || createFallbackState()
}

export function calculateTotalRemainingValueCny(servers = [], rateState = null, now = Date.now()) {
  const effectiveState = rateState && rateState.rates ? rateState : createFallbackState()
  const rates = effectiveState.rates
  let totalCny = 0
  let countedNodes = 0
  const usedSet = new Set()
  const missingSet = new Set()

  for (const server of servers) {
    const priceNum = extractPriceNumber(server)
    if (!Number.isFinite(priceNum)) continue

    const expire = getExpireInfo(server, 'zh', now)
    if (!expire || expire.daysLeft <= 0 || expire.daysLeft > 3650) continue

    const cycleKey = String(server?.billing_cycle || 'month').trim()
    const months = (CYCLE_MAP[cycleKey] || CYCLE_MAP.month).months
    const targetMs = toUtcMs(expire.date)
    const startMs = toUtcMs(addMonths(expire.date, -months))
    if (!Number.isFinite(targetMs) || !Number.isFinite(startMs)) continue

    const cycleDays = Math.max(1, Math.round((targetMs - startMs) / 86_400_000))
    const remainingForeign = priceNum * (expire.daysLeft / cycleDays)
    const code = resolveCurrencyCode(server)
    usedSet.add(code)

    const rate = code === 'CNY' ? 1 : Number(rates[code])
    if (!Number.isFinite(rate) || rate <= 0) {
      missingSet.add(code)
      continue
    }

    totalCny += remainingForeign / rate
    countedNodes += 1
  }

  const usdRate = Number(rates.USD) > 0 ? Number(rates.USD) : FALLBACK_RATES.USD

  return {
    totalCny,
    totalUsd: totalCny * usdRate,
    countedNodes,
    usedCurrencies: [...usedSet],
    missingCurrencies: [...missingSet],
    rateDate: effectiveState.date || '',
    rateSource: effectiveState.source || 'fallback'
  }
}

export function formatCnyAmount(amount) {
  const val = Number(amount)
  const safe = Number.isFinite(val) && val > 0 ? val : 0
  return `¥${safe.toFixed(2)}`
}

export function formatUsdAmount(amount) {
  const val = Number(amount)
  const safe = Number.isFinite(val) && val > 0 ? val : 0
  return `$${safe.toFixed(2)}`
}
