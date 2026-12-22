import { PING_THRESHOLDS } from './constants.js'

export const PROBE_DEFINITIONS = Object.freeze([
  { key: 'ct', pingField: 'ping_ct', lossField: 'loss_ct', configNameKey: 'custom_ct_name', fallbackZh: '电信', fallbackEn: 'CT', color: '#2563EB' },
  { key: 'cu', pingField: 'ping_cu', lossField: 'loss_cu', configNameKey: 'custom_cu_name', fallbackZh: '联通', fallbackEn: 'CU', color: '#EA580C' },
  { key: 'cm', pingField: 'ping_cm', lossField: 'loss_cm', configNameKey: 'custom_cm_name', fallbackZh: '移动', fallbackEn: 'CM', color: '#059669' },
  { key: 'bd', pingField: 'ping_bd', lossField: 'loss_bd', configNameKey: 'custom_bd_name', fallbackZh: 'BGP', fallbackEn: 'BGP', color: '#7C3AED' },
  { key: 'node_1', pingField: 'ping_node_1', lossField: 'loss_node_1', configNameKey: 'node_1_name', fallbackZh: 'Node 1', fallbackEn: 'Node 1', color: '#0891B2' },
  { key: 'node_2', pingField: 'ping_node_2', lossField: 'loss_node_2', configNameKey: 'node_2_name', fallbackZh: 'Node 2', fallbackEn: 'Node 2', color: '#D97706' },
  { key: 'node_3', pingField: 'ping_node_3', lossField: 'loss_node_3', configNameKey: 'node_3_name', fallbackZh: 'Node 3', fallbackEn: 'Node 3', color: '#DB2777' },
  { key: 'node_4', pingField: 'ping_node_4', lossField: 'loss_node_4', configNameKey: 'node_4_name', fallbackZh: 'Node 4', fallbackEn: 'Node 4', color: '#4F46E5' }
])

/**
 * 探测值三态归一化：
 * - 'disabled': false / 'false' / undefined（未配置/未取样，不显示）
 * - 'timeout': null（本轮明确探测超时，显示 Timeout/超时，图表断线）
 * - 'ok': 有限数值（含 0，必须正常显示）
 */
export function getProbeState(value) {
  if (value === undefined || value === false || value === 'false') {
    return 'disabled'
  }
  if (value === null) {
    return 'timeout'
  }
  const num = Number(value)
  if (!Number.isFinite(num)) {
    return 'disabled'
  }
  return 'ok'
}

const CN_HK_TW_REGIONS = new Set(['CN', 'HK', 'MO', 'TW'])
const APAC_REGIONS = new Set(['JP', 'KR', 'SG', 'MY', 'TH', 'VN', 'PH', 'ID', 'KH', 'LA', 'MM', 'BN', 'MN'])
const AMERICAS_REGIONS = new Set(['US', 'CA', 'MX', 'BR', 'AR', 'CL', 'CO', 'PE', 'PA', 'CR', 'UY', 'EC'])

/**
 * 地域自适应延迟阈值：
 * - global 或未知地区：对齐上游默认 80 / 160 / 240ms
 * - CN/HK/MO/TW：60 / 100 / 140ms
 * - 亚太其他地区（JP/KR/SG 等）：80 / 115 / 145ms（50ms 绿，150ms 红）
 * - 美洲（US/CA 等）：170 / 220 / 270ms（美西 150ms 绿）
 * - 其他已知两字母国家码（欧美/澳新/中东/南亚/非洲）：185 / 240 / 290ms
 */
function getLatencyThresholds(region = '', mode = 'regional') {
  const globalThresholds = {
    good: PING_THRESHOLDS.GOOD,
    fair: PING_THRESHOLDS.FAIR,
    high: PING_THRESHOLDS.HIGH,
    profile: 'global'
  }
  if (mode === 'global') return globalThresholds

  const code = String(region || '').trim().toUpperCase()
  if (!code || code === 'XX' || !/^[A-Z]{2}$/.test(code)) {
    return globalThresholds
  }
  if (CN_HK_TW_REGIONS.has(code)) {
    return { good: 60, fair: 100, high: 140, profile: 'cn_hk_tw' }
  }
  if (APAC_REGIONS.has(code)) {
    return { good: 80, fair: 115, high: 145, profile: 'apac' }
  }
  if (AMERICAS_REGIONS.has(code)) {
    return { good: 170, fair: 220, high: 270, profile: 'americas' }
  }
  return { good: 185, fair: 240, high: 290, profile: 'emea_oceania' }
}

function getLatencyLevel(
  pingState,
  pingValue,
  { region = '', mode = 'regional', lossState = 'disabled', lossValue = null } = {}
) {
  if (pingState === 'timeout') return 'timeout'
  if (pingState !== 'ok') return 'disabled'

  const ms = Number(pingValue)
  const thresholds = getLatencyThresholds(region, mode)
  let level = 'bad'
  if (ms < thresholds.good) level = 'good'
  else if (ms < thresholds.fair) level = 'fair'
  else if (ms < thresholds.high) level = 'high'

  if (lossState === 'ok' && Number.isFinite(Number(lossValue))) {
    const loss = Number(lossValue)
    if (loss >= 20) return 'bad'
    if (loss >= 5 && level === 'good') return 'fair'
  }

  return level
}

function getLossLevel(lossState, lossValue, pingState = 'disabled') {
  if (lossState === 'ok' && Number.isFinite(Number(lossValue))) {
    const loss = Number(lossValue)
    if (loss <= 0) return 'good'
    if (loss < 5) return 'fair'
    if (loss < 20) return 'high'
    if (loss >= 100) return 'timeout'
    return 'bad'
  }
  if (lossState === 'timeout') return 'timeout'
  if (pingState === 'timeout') return 'timeout'
  return 'empty'
}

export function resolveProbeName(key, appConfig = {}, lang = 'zh') {
  const def = PROBE_DEFINITIONS.find((item) => item.key === key)
  if (!def) return key
  const custom = String(appConfig?.[def.configNameKey] || '').trim()
  if (custom) return custom
  return lang === 'zh' ? def.fallbackZh : def.fallbackEn
}

export function getServerLatencyItems(server, appConfig = {}, lang = 'zh', maxCount = null, thresholdMode = 'regional') {
  if (!server) return []
  const items = []
  for (const def of PROBE_DEFINITIONS) {
    const rawPing = server[def.pingField]
    const rawLoss = server[def.lossField]
    const pingState = getProbeState(rawPing)
    const lossState = getProbeState(rawLoss)

    // 仅当延迟与丢包都处于未配置/未采样状态时隐藏
    if (pingState === 'disabled' && lossState === 'disabled') continue

    const pingValue = pingState === 'ok' ? Number(rawPing) : null
    const lossValue = lossState === 'ok' ? Number(rawLoss) : null

    items.push({
      key: def.key,
      label: resolveProbeName(def.key, appConfig, lang),
      color: def.color,
      pingState,
      pingValue,
      lossState,
      lossValue,
      level: getLatencyLevel(pingState, pingValue, {
        region: server.region,
        mode: thresholdMode,
        lossState,
        lossValue
      }),
      lossLevel: getLossLevel(lossState, lossValue, pingState)
    })

    if (typeof maxCount === 'number' && maxCount > 0 && items.length >= maxCount) {
      break
    }
  }
  return items
}

export function extractLatencyBlockRows(server, appConfig = {}, lang = 'zh', options = {}) {
  if (!server) return []
  const maxCount = Math.min(4, Math.max(1, Number(options.maxCount) || 4))
  const thresholdMode = options.thresholdMode === 'global' ? 'global' : 'regional'
  const showHistory = options.showHistory !== false

  const items = getServerLatencyItems(server, appConfig, lang, maxCount, thresholdMode)
  const thresholds = getLatencyThresholds(server.region, thresholdMode)
  const windowSize = Math.max(10, Math.min(30, Number(appConfig?.latency_window?.points) || 20))
  const pingRows = Array.isArray(server.ping) ? server.ping : []
  const lossRows = Array.isArray(server.loss) ? server.loss : []
  const canUseHistory = showHistory && pingRows.length > 0

  // 按时间升序排列历史窗口（保持真实上报时间，绝不伪造缺失数据）
  let orderedPing = []
  const lossByTs = new Map()
  if (canUseHistory) {
    orderedPing = pingRows
      .filter((row) => row && typeof row === 'object')
      .map((row) => ({ ts: Number(row.ts ?? row.timestamp) || 0, row }))
      .sort((a, b) => a.ts - b.ts)

    for (const row of lossRows) {
      if (row && typeof row === 'object') {
        const ts = Number(row.ts ?? row.timestamp) || 0
        if (ts > 0) lossByTs.set(ts, row)
      }
    }
  }

  // 无历史窗口时，若开启了历史色块条，则使用 (windowSize - 1) 个空槽 + 末尾 1 个实时状态色块，保持视觉规格一致
  const buildFallbackBlocks = (item) => {
    const blocks = []
    for (let i = 0; i < Math.max(0, windowSize - 1); i++) {
      blocks.push({
        state: 'empty',
        level: 'empty',
        lossLevel: 'empty',
        ts: 0,
        value: null,
        lossState: 'disabled',
        lossValue: null
      })
    }
    blocks.push({
      state: item.pingState === 'ok' ? 'ok' : item.pingState === 'timeout' ? 'timeout' : 'empty',
      level: item.pingState === 'ok' || item.pingState === 'timeout' ? item.level : 'empty',
      lossLevel: getLossLevel(item.lossState, item.lossValue, item.pingState),
      ts: Number(server.last_updated || server.timestamp) || 0,
      value: item.pingValue,
      lossState: item.lossState,
      lossValue: item.lossValue
    })
    return blocks
  }

  return items.map((item) => {
    if (!showHistory) {
      return { ...item, thresholds, hasBlocks: false, blocks: [] }
    }

    if (!canUseHistory) {
      return { ...item, thresholds, hasBlocks: true, blocks: buildFallbackBlocks(item) }
    }

    const rawPoints = []
    orderedPing.forEach(({ ts, row }, idx) => {
      const pState = getProbeState(row[item.key])
      const lossRow = (ts > 0 ? lossByTs.get(ts) : undefined) ?? lossRows[idx]
      const lState = getProbeState(lossRow?.[item.key])
      const lVal = lState === 'ok' ? Number(lossRow[item.key]) : null

      if (pState === 'ok') {
        const val = Number(row[item.key])
        rawPoints.push({
          state: 'ok',
          level: getLatencyLevel('ok', val, {
            region: server.region,
            mode: thresholdMode,
            lossState: lState,
            lossValue: lVal
          }),
          lossLevel: getLossLevel(lState, lVal, pState),
          ts,
          value: val,
          lossState: lState,
          lossValue: lVal
        })
      } else if (pState === 'timeout') {
        rawPoints.push({
          state: 'timeout',
          level: 'timeout',
          lossLevel: getLossLevel(lState, lVal, pState),
          ts,
          value: null,
          lossState: lState,
          lossValue: lVal
        })
      } else {
        rawPoints.push({
          state: 'empty',
          level: 'empty',
          lossLevel: getLossLevel(lState, lVal, pState),
          ts,
          value: null,
          lossState: lState,
          lossValue: lVal
        })
      }
    })

    const hasMeasured = rawPoints.some((pt) => pt.state === 'ok' || pt.state === 'timeout')
    if (!hasMeasured) {
      return { ...item, thresholds, hasBlocks: true, blocks: buildFallbackBlocks(item) }
    }

    const sliced = rawPoints.slice(-windowSize)
    const padCount = Math.max(0, windowSize - sliced.length)
    const blocks = []
    for (let i = 0; i < padCount; i++) {
      blocks.push({
        state: 'empty',
        level: 'empty',
        lossLevel: 'empty',
        ts: 0,
        value: null,
        lossState: 'disabled',
        lossValue: null
      })
    }
    blocks.push(...sliced)

    return { ...item, thresholds, hasBlocks: true, blocks }
  })
}
