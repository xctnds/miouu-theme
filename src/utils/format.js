import { TIME } from './constants.js'

export function normalizeTimestamp(value, fallback = null) {
  const num = Number(value)
  if (Number.isFinite(num) && num > 0) {
    return num < 10_000_000_000 ? num * 1000 : num
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = new Date(value).getTime()
    if (Number.isFinite(parsed) && parsed > 0) return parsed
  }
  return fallback
}

export function isEnabledFlag(value) {
  return value === true || value === 1 || value === '1' || value === 'true'
}

export function isServerOnline(server, now = Date.now()) {
  const ts = normalizeTimestamp(server?.last_updated ?? server?.timestamp)
  if (!ts) return false
  return now - ts < TIME.ONLINE_THRESHOLD_MS
}

export function formatBytes(bytes, decimals = 1) {
  const val = Number(bytes)
  if (!Number.isFinite(val) || val <= 0) return '0 B'
  const k = 1024
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
  const i = Math.max(0, Math.min(units.length - 1, Math.floor(Math.log(val) / Math.log(k))))
  const num = val / Math.pow(k, i)
  return `${num.toFixed(i === 0 ? 0 : decimals)} ${units[i]}`
}

export function formatSpeed(bps) {
  const val = Number(bps)
  if (!Number.isFinite(val) || val <= 0) return '0 B/s'
  const k = 1024
  const units = ['B/s', 'KB/s', 'MB/s', 'GB/s']
  const i = Math.max(0, Math.min(units.length - 1, Math.floor(Math.log(val) / Math.log(k))))
  const num = val / Math.pow(k, i)
  return `${num.toFixed(i === 0 ? 0 : i === 1 ? 0 : 1)} ${units[i]}`
}

export function formatMemoryMb(mb, compact = false) {
  const val = Number(mb)
  if (!Number.isFinite(val) || val <= 0) return '0 MB'
  if (val >= 1024) {
    const gb = val / 1024
    const digits = compact ? (gb >= 10 ? 0 : 1) : (gb >= 100 ? 0 : 1)
    return `${gb.toFixed(digits)} GB`
  }
  return `${Math.round(val)} MB`
}

const NOMINAL_RAM_TIERS_MB = [
  128, 192, 256, 384, 512, 768, 1024, 1536, 2048, 3072, 4096, 6144, 8192,
  12288, 16384, 24576, 32768, 49152, 65536, 98304, 131072, 262144
]

const NOMINAL_DISK_TIERS_GB = [
  5, 8, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100, 120, 150, 160, 200, 240, 250,
  256, 300, 400, 500, 512, 600, 800, 1000, 1024, 2000, 2048
]

export function formatNominalMemoryMb(mb) {
  const val = Number(mb)
  if (!Number.isFinite(val) || val <= 0) return '0 MB'
  const tier = NOMINAL_RAM_TIERS_MB.find((t) => t >= val)
  if (tier && (tier - val) / tier <= 0.12) {
    if (tier >= 1024) {
      const gb = tier / 1024
      return `${Number.isInteger(gb) ? gb : gb.toFixed(1)} GB`
    }
    return `${tier} MB`
  }
  return formatMemoryMb(val, true)
}

export function formatNominalDiskMb(mb) {
  const val = Number(mb)
  if (!Number.isFinite(val) || val <= 0) return '0 MB'
  const gb = val / 1024
  const tier = NOMINAL_DISK_TIERS_GB.find((t) => t >= gb)
  if (tier && (tier - gb) / tier <= 0.06) {
    return `${tier} GB`
  }
  return formatMemoryMb(val, true)
}

export function formatPercent(used, total) {
  const u = Number(used)
  const t = Number(total)
  if (!Number.isFinite(t) || t <= 0 || !Number.isFinite(u) || u <= 0) return 0
  return Math.max(0, Math.min(100, (u / t) * 100))
}

export function formatUptime(bootTime, lang = 'zh') {
  const start = normalizeTimestamp(bootTime)
  if (!start) return '--'
  const diffSec = Math.max(0, Math.floor((Date.now() - start) / 1000))
  const days = Math.floor(diffSec / 86400)
  const hours = Math.floor((diffSec % 86400) / 3600)
  const mins = Math.floor((diffSec % 3600) / 60)

  if (lang === 'zh') {
    if (days > 0) return `${days}天 ${hours}小时`
    if (hours > 0) return `${hours}小时 ${mins}分`
    return `${mins}分钟`
  }
  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${mins}m`
  return `${mins}m`
}

export function formatDateTime(ts) {
  const n = normalizeTimestamp(ts)
  if (!n) return '--'
  const d = new Date(n)
  const p = (v) => String(v).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

export function formatShortTime(ts, showDate = false) {
  const n = normalizeTimestamp(ts)
  if (!n) return ''
  const d = new Date(n)
  const p = (v) => String(v).padStart(2, '0')
  if (showDate) {
    return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
  }
  return `${p(d.getHours())}:${p(d.getMinutes())}`
}

export function parseGpuInfo(raw) {
  if (!raw) return []
  let arr = raw
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (!trimmed) return []
    try {
      arr = JSON.parse(trimmed)
    } catch {
      return []
    }
  }
  if (!Array.isArray(arr)) return []
  return arr
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => ({
      id: item.id !== undefined ? String(item.id) : String(idx),
      name: String(item.name || `GPU ${idx}`),
      info: item.info === null || item.info === undefined || item.info === '' ? null : Number(item.info)
    }))
}

export function hasValidDiskIo(disk) {
  if (!disk || typeof disk !== 'object') return false
  const keys = ['read_bps', 'write_bps', 'read_iops', 'write_iops', 'await_ms', 'util']
  return keys.some((k) => Number(disk[k]) > 0)
}

export const CYCLE_MAP = {
  month: { months: 1, zh: '月', en: 'M' },
  quarter: { months: 3, zh: '季', en: 'Q' },
  half_year: { months: 6, zh: '半年', en: 'HY' },
  year: { months: 12, zh: '年', en: 'Y' },
  two_years: { months: 24, zh: '2年', en: '2Y' },
  three_years: { months: 36, zh: '3年', en: '3Y' },
  four_years: { months: 48, zh: '4年', en: '4Y' },
  five_years: { months: 60, zh: '5年', en: '5Y' }
}

export function formatPrice(server, lang = 'zh') {
  const raw = server?.price
  if (raw === null || raw === undefined) return ''
  const trimmed = String(raw).trim()
  if (!trimmed) return ''
  if (trimmed === '0' || trimmed === '-1') {
    return lang === 'zh' ? '免费' : 'Free'
  }
  const num = Number.parseFloat(trimmed.replace(/,/g, '').match(/-?[\d.]+/)?.[0] || '')
  if (!Number.isFinite(num)) return ''
  if (num === 0 || num === -1) {
    return lang === 'zh' ? '免费' : 'Free'
  }
  const currency = String(server?.currency || '').trim() || '$'
  const cycleKey = String(server?.billing_cycle || 'month').trim()
  const cycle = CYCLE_MAP[cycleKey] || CYCLE_MAP.month
  const cycleLabel = lang === 'zh' ? cycle.zh : cycle.en
  const formatted = Number.isInteger(num) ? String(num) : num.toFixed(2)
  return `${currency}${formatted}/${cycleLabel}`
}

function parseDateOnly(value) {
  const match = String(value || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return null
  const y = Number(match[1])
  const m = Number(match[2])
  const d = Number(match[3])
  const date = new Date(Date.UTC(y, m - 1, d))
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return null
  }
  return { y, m, d }
}

export function addMonths(dateStr, months) {
  const parsed = parseDateOnly(dateStr)
  if (!parsed) return dateStr
  const total = parsed.m - 1 + months
  const y = parsed.y + Math.floor(total / 12)
  const m = ((total % 12) + 12) % 12 + 1
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const d = Math.min(parsed.d, lastDay)
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export function getExpireInfo(server, lang = 'zh', now = Date.now()) {
  const original = String(server?.expire_date || '').trim()
  if (!original || !parseDateOnly(original)) return null

  let effectiveDate = original
  const autoRenew = isEnabledFlag(server?.auto_renewal)
  if (autoRenew) {
    const today = new Date(now).toISOString().slice(0, 10)
    const months = (CYCLE_MAP[String(server?.billing_cycle || 'month')] || CYCLE_MAP.month).months
    let guard = 0
    while (effectiveDate <= today && guard < 240) {
      effectiveDate = addMonths(effectiveDate, months)
      guard += 1
    }
  }

  const parsed = parseDateOnly(effectiveDate)
  const targetMs = Date.UTC(parsed.y, parsed.m - 1, parsed.d)
  const todayDate = new Date(now)
  const todayMs = Date.UTC(todayDate.getUTCFullYear(), todayDate.getUTCMonth(), todayDate.getUTCDate())
  const daysLeft = Math.ceil((targetMs - todayMs) / 86_400_000)

  let label
  let tone = 'normal'
  if (daysLeft < 0) {
    label = lang === 'zh' ? `已过期 ${Math.abs(daysLeft)} 天` : `Expired ${Math.abs(daysLeft)}d`
    tone = 'danger'
  } else if (daysLeft === 0) {
    label = lang === 'zh' ? '今日到期' : 'Due today'
    tone = 'danger'
  } else if (daysLeft <= 7) {
    label = lang === 'zh' ? `剩 ${daysLeft} 天` : `${daysLeft}d left`
    tone = 'warn'
  } else if (daysLeft > 3650) {
    label = lang === 'zh' ? '长期有效' : 'Long-term'
  } else {
    label = lang === 'zh' ? `剩 ${daysLeft} 天` : `${daysLeft}d`
  }

  return { date: effectiveDate, daysLeft, label, tone, autoRenew }
}

export function parseTrafficQuota(server) {
  const raw = String(server?.traffic_limit || '').trim()
  if (!raw) return null
  const match = raw.match(/^([\d.]+)\s*(B|KB|K|MB|M|GB|G|TB|T|PB|P)?$/i)
  if (!match) return null
  const num = Number.parseFloat(match[1])
  if (!Number.isFinite(num) || num <= 0) return null
  const unit = (match[2] || 'GB').toUpperCase()
  const mult = {
    B: 1,
    K: 1024,
    KB: 1024,
    M: 1024 ** 2,
    MB: 1024 ** 2,
    G: 1024 ** 3,
    GB: 1024 ** 3,
    T: 1024 ** 4,
    TB: 1024 ** 4,
    P: 1024 ** 5,
    PB: 1024 ** 5
  }[unit]
  if (!mult) return null

  const limitBytes = num * mult
  const rx = Number(server?.net_rx_monthly) || 0
  const tx = Number(server?.net_tx_monthly) || 0
  const calc = String(server?.traffic_calc_type || 'total').toLowerCase()
  let usedBytes = rx + tx
  if (calc === 'dl' || calc === 'in' || calc === 'rx') usedBytes = rx
  else if (calc === 'ul' || calc === 'out' || calc === 'tx') usedBytes = tx
  else if (calc === 'max') usedBytes = Math.max(rx, tx)

  const percent = Math.max(0, Math.min(100, (usedBytes / limitBytes) * 100))
  return { usedBytes, limitBytes, percent, rxBytes: rx, txBytes: tx, calcType: calc }
}

export function getTrafficFlowSummary(server) {
  const mRx = Math.max(0, Number(server?.net_rx_monthly) || 0)
  const mTx = Math.max(0, Number(server?.net_tx_monthly) || 0)
  const hasMonthly = mRx + mTx > 0
  const rxBytes = hasMonthly ? mRx : Math.max(0, Number(server?.net_rx) || 0)
  const txBytes = hasMonthly ? mTx : Math.max(0, Number(server?.net_tx) || 0)
  const totalBytes = rxBytes + txBytes
  const rxPercent = totalBytes > 0 ? (rxBytes / totalBytes) * 100 : 0
  const txPercent = totalBytes > 0 ? (txBytes / totalBytes) * 100 : 0
  return { rxBytes, txBytes, totalBytes, rxPercent, txPercent, isMonthly: hasMonthly }
}

export function parseTags(tags) {
  if (!tags || typeof tags !== 'string') return []
  return tags
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

export function mergeServerMetrics(target, data, receiveTs = Date.now()) {
  if (!target || !data || typeof data !== 'object') return target
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) {
      target[key] = value
    }
  }
  target.last_updated = receiveTs
  target.timestamp = receiveTs
  return target
}
