<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAppState } from '@/composables/useAppState.js'
import { useVisibilityWs } from '@/composables/useVisibilityWs.js'
import MetricChart from '@/components/MetricChart.vue'
import NetArrow from '@/components/NetArrow.vue'
import WsTimeoutBanner from '@/components/WsTimeoutBanner.vue'
import { createLiveSocket, fetchServerDetail, fetchServerHistory } from '@/utils/api.js'
import { getAdminEntryUrl } from '@/utils/config.js'
import { ALLOWED_HISTORY_HOURS, DEFAULT_HISTORY_HOURS } from '@/utils/constants.js'
import {
  formatBytes,
  formatDateTime,
  formatMemoryMb,
  formatPercent,
  formatPrice,
  formatShortTime,
  formatSpeed,
  formatUptime,
  getExpireInfo,
  getTrafficFlowSummary,
  hasValidDiskIo,
  isEnabledFlag,
  isServerOnline,
  mergeServerMetrics,
  parseGpuInfo,
  parseTags,
  parseTrafficQuota
} from '@/utils/format.js'
import { getProbeState, getServerLatencyItems, PROBE_DEFINITIONS, resolveProbeName } from '@/utils/latency.js'
import { getFlagUrl, getOsDisplayName, getOsIconUrl, getRegionDisplayName } from '@/utils/osIcon.js'

const route = useRoute()
const { state, t, setWsState } = useAppState()

const serverId = computed(() => String(route.params.id || ''))
const apiIndex = computed(() => {
  const n = Number(route.query.api)
  return Number.isInteger(n) && n >= 0 ? n : 0
})

const loading = ref(true)
const detailError = ref('')
const server = ref(null)
const flagFailed = ref(false)
const osFailed = ref(false)

const selectedHours = ref(DEFAULT_HISTORY_HOURS)
const historyRows = ref([])
const historyLoading = ref(false)
const historyError = ref('')
const historyNeedAuth = ref(false)
const latencyChartTab = ref('ping') // 'ping' | 'loss'

const wsTimedOut = ref(false)
const timeoutDismissed = ref(false)

let liveSocket = null
let unmounted = false

const rangeOptions = computed(() => [
  { value: 0.167, label: t('range10m') },
  { value: 0.5, label: t('range30m') },
  { value: 1, label: t('range1h') },
  { value: 6, label: t('range6h') },
  { value: 12, label: t('range12h') },
  { value: 24, label: t('range24h') },
  { value: 48, label: t('range48h') },
  { value: 96, label: t('range4d') },
  { value: 168, label: t('range7d') }
])

const online = computed(() => isServerOnline(server.value))
const regionTitle = computed(() => getRegionDisplayName(server.value?.region, state.lang))
const flagUrl = computed(() => (flagFailed.value ? '' : getFlagUrl(server.value?.region)))
const osUrl = computed(() => (osFailed.value ? '' : getOsIconUrl(server.value?.os)))
const osName = computed(() => getOsDisplayName(server.value?.os))
const tags = computed(() => parseTags(server.value?.tags))
const gpuList = computed(() => parseGpuInfo(server.value?.gpu_info))
const showDiskIo = computed(() => hasValidDiskIo(server.value?.disk))
const allLatencyItems = computed(() =>
  getServerLatencyItems(server.value, state.config, state.lang, null, state.latencyThresholdMode)
)
const priceText = computed(() => formatPrice(server.value, state.lang))
const expireInfo = computed(() => getExpireInfo(server.value, state.lang))
const quota = computed(() => parseTrafficQuota(server.value))
const flowSummary = computed(() => getTrafficFlowSummary(server.value))
const adminUrl = computed(() => getAdminEntryUrl())

const cpuPct = computed(() => {
  if (!online.value) return 0
  const n = Number(server.value?.cpu)
  return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0
})
const ramPct = computed(() => formatPercent(server.value?.ram_used, server.value?.ram_total))
const swapPct = computed(() => formatPercent(server.value?.swap_used, server.value?.swap_total))
const diskPct = computed(() => formatPercent(server.value?.disk_used, server.value?.disk_total))

const ipStackText = computed(() => {
  const v4 = isEnabledFlag(server.value?.ip_v4)
  const v6 = isEnabledFlag(server.value?.ip_v6)
  if (v4 && v6) return 'IPv4 / IPv6'
  if (v4) return 'IPv4'
  if (v6) return 'IPv6'
  return '--'
})

const showDateOnXAxis = computed(() => selectedHours.value >= 24)
const buildLabels = (rows) =>
  rows.map((row) => formatShortTime(row.timestamp, showDateOnXAxis.value))

const cpuRamRows = computed(() =>
  historyRows.value.filter((r) => r.cpu !== undefined || r.ram_used !== undefined)
)
const cpuRamLabels = computed(() => buildLabels(cpuRamRows.value))

const cpuRamDatasets = computed(() => [
  {
    label: t('cpu'),
    data: cpuRamRows.value.map((r) => (r.cpu === undefined || r.cpu === null ? null : Number(Number(r.cpu).toFixed(1)))),
    borderColor: '#2563EB',
    backgroundColor: 'rgba(37, 99, 235, 0.08)',
    fill: true
  },
  {
    label: t('memory'),
    data: cpuRamRows.value.map((r) => {
      if (r.ram_used === undefined || r.ram_used === null || !server.value?.ram_total) return null
      return Number(formatPercent(r.ram_used, server.value.ram_total).toFixed(1))
    }),
    borderColor: '#10B981',
    backgroundColor: 'rgba(16, 185, 129, 0.06)',
    fill: true
  }
])

const netRows = computed(() =>
  historyRows.value.filter((r) => r.net_in_speed !== undefined || r.net_out_speed !== undefined)
)
const netLabels = computed(() => buildLabels(netRows.value))

const netDatasets = computed(() => [
  {
    label: t('liveDownload'),
    data: netRows.value.map((r) => (r.net_in_speed === undefined || r.net_in_speed === null ? null : Number(r.net_in_speed))),
    borderColor: '#2563EB',
    backgroundColor: 'rgba(37, 99, 235, 0.08)',
    fill: true
  },
  {
    label: t('liveUpload'),
    data: netRows.value.map((r) => (r.net_out_speed === undefined || r.net_out_speed === null ? null : Number(r.net_out_speed))),
    borderColor: '#10B981',
    backgroundColor: 'rgba(16, 185, 129, 0.06)',
    fill: true
  }
])

// 直接复用 /api/history/all 返回的 ping_* / loss_* 字段，独立过滤缺失该字段的高频增量点，严格保留 false 隐藏、null 断线、0 显示
const latencyRows = computed(() => {
  const mode = latencyChartTab.value
  return historyRows.value.filter((row) =>
    PROBE_DEFINITIONS.some((def) => {
      const val = row[mode === 'ping' ? def.pingField : def.lossField]
      return val !== undefined && val !== false
    })
  )
})
const latencyLabels = computed(() => buildLabels(latencyRows.value))

const latencyDatasets = computed(() => {
  const mode = latencyChartTab.value
  const list = []
  for (const def of PROBE_DEFINITIONS) {
    const field = mode === 'ping' ? def.pingField : def.lossField
    let hasVisible = false
    const values = latencyRows.value.map((row) => {
      const st = getProbeState(row[field])
      if (st === 'ok') {
        hasVisible = true
        return Number(row[field])
      }
      if (st === 'timeout') {
        hasVisible = true
        return null
      }
      return null
    })
    if (!hasVisible) continue
    list.push({
      label: resolveProbeName(def.key, state.config, state.lang),
      data: values,
      borderColor: def.color,
      backgroundColor: 'transparent',
      fill: false,
      spanGaps: false
    })
  }
  return list
})

const diskIoRows = computed(() => historyRows.value.filter((r) => hasValidDiskIo(r.disk)))
const diskIoLabels = computed(() => buildLabels(diskIoRows.value))
const hasHistoryDiskIo = computed(() => diskIoRows.value.length > 0)
const diskIoDatasets = computed(() => [
  {
    label: t('diskRead'),
    data: diskIoRows.value.map((r) => Number(r.disk.read_bps || 0)),
    borderColor: '#2563EB',
    backgroundColor: 'rgba(37, 99, 235, 0.06)',
    fill: true
  },
  {
    label: t('diskWrite'),
    data: diskIoRows.value.map((r) => Number(r.disk.write_bps || 0)),
    borderColor: '#EA580C',
    backgroundColor: 'rgba(234, 88, 12, 0.06)',
    fill: true
  }
])

const gpuPalette = ['#7C3AED', '#2563EB', '#059669', '#D97706']
const gpuRows = computed(() => historyRows.value.filter((r) => parseGpuInfo(r.gpu_info).length > 0))
const gpuLabels = computed(() => buildLabels(gpuRows.value))
const gpuDatasets = computed(() => {
  const byId = new Map()
  gpuRows.value.forEach((row, rowIdx) => {
    const parsed = parseGpuInfo(row.gpu_info)
    for (const g of parsed) {
      if (!byId.has(g.id)) {
        byId.set(g.id, { name: g.name, values: new Array(gpuRows.value.length).fill(null) })
      }
      byId.get(g.id).values[rowIdx] = g.info === null || !Number.isFinite(g.info) ? null : g.info
    }
  })
  return [...byId.values()].map((item, idx) => ({
    label: item.name,
    data: item.values,
    borderColor: gpuPalette[idx % gpuPalette.length],
    backgroundColor: 'transparent',
    fill: false
  }))
})

const closeLiveSocket = () => {
  if (liveSocket) {
    liveSocket.close()
    liveSocket = null
  }
  if (!wsTimedOut.value) setWsState('disconnected')
}

const connectLiveSocket = () => {
  closeLiveSocket()
  if (wsTimedOut.value || unmounted || !serverId.value) return

  liveSocket = createLiveSocket({
    subscribe: serverId.value,
    apiIndex: apiIndex.value,
    timeoutMinutes: state.config.frontend_ws_timeout_minutes || 0,
    onBatchSamples(extracted) {
      if (!server.value) return
      const matched = extracted.filter((e) => e.serverId === serverId.value)
      if (matched.length === 0) return

      const nextServer = { ...server.value }
      const appendedRows = []
      for (const entry of matched) {
        for (const sample of entry.samples) {
          mergeServerMetrics(nextServer, sample.data, entry.receiveTs)
          if (selectedHours.value === DEFAULT_HISTORY_HOURS) {
            appendedRows.push({
              timestamp: sample.ts,
              ...sample.data
            })
          }
        }
      }
      server.value = nextServer

      if (selectedHours.value === DEFAULT_HISTORY_HOURS && appendedRows.length > 0) {
        const merged = [...historyRows.value, ...appendedRows]
        historyRows.value = merged.length > 300 ? merged.slice(merged.length - 300) : merged
      }
    },
    onStatus({ state: nextState }) {
      if (wsTimedOut.value) {
        setWsState('paused')
        return
      }
      setWsState(nextState)
    },
    onTimeout() {
      wsTimedOut.value = true
      timeoutDismissed.value = false
      closeLiveSocket()
      setWsState('paused')
    }
  })
}

const loadHistory = async (hours) => {
  const safeHours = ALLOWED_HISTORY_HOURS.includes(Number(hours)) ? Number(hours) : DEFAULT_HISTORY_HOURS
  selectedHours.value = safeHours
  historyLoading.value = true
  historyError.value = ''
  historyNeedAuth.value = false
  try {
    const rows = await fetchServerHistory(serverId.value, safeHours, apiIndex.value)
    if (unmounted) return
    historyRows.value = rows
  } catch (err) {
    if (unmounted) return
    historyRows.value = []
    if (err?.status === 401) {
      historyNeedAuth.value = true
    } else {
      historyError.value = err?.message || t('loadError')
    }
  } finally {
    if (!unmounted) historyLoading.value = false
  }
}

const loadDetailOnly = async () => {
  try {
    const data = await fetchServerDetail(serverId.value, apiIndex.value)
    if (unmounted) return
    server.value = data
    detailError.value = ''
    flagFailed.value = false
    osFailed.value = false
  } catch (err) {
    if (unmounted) return
    detailError.value = err?.status === 404 ? t('serverNotFound') : (err?.message || t('loadError'))
  }
}

const initDetail = async () => {
  loading.value = true
  detailError.value = ''
  await Promise.all([loadDetailOnly(), loadHistory(DEFAULT_HISTORY_HOURS)])
  if (!unmounted) {
    loading.value = false
    if (!detailError.value && document.visibilityState === 'visible') {
      connectLiveSocket()
    }
  }
}

const resumeFromTimeout = async () => {
  wsTimedOut.value = false
  timeoutDismissed.value = false
  await loadDetailOnly()
  connectLiveSocket()
}

useVisibilityWs({
  onHide() {
    closeLiveSocket()
  },
  async onResume() {
    if (wsTimedOut.value) return
    await loadDetailOnly()
    if (!unmounted && document.visibilityState === 'visible' && !wsTimedOut.value && !detailError.value) {
      connectLiveSocket()
    }
  }
})

watch([serverId, apiIndex], () => {
  closeLiveSocket()
  wsTimedOut.value = false
  timeoutDismissed.value = false
  initDetail()
})

onMounted(initDetail)
onUnmounted(() => {
  unmounted = true
  closeLiveSocket()
})
</script>

<template>
  <main class="page-container">
    <div class="detail-nav">
      <router-link to="/" class="back-link">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
          <path d="m15 18-6-6 6-6" />
        </svg>
        <span>{{ t('backToList') }}</span>
      </router-link>
    </div>

    <WsTimeoutBanner
      :visible="wsTimedOut && !timeoutDismissed"
      @resume="resumeFromTimeout"
      @dismiss="timeoutDismissed = true"
    />

    <div v-if="loading" class="detail-loading card-surface">{{ t('loading') }}</div>

    <div v-else-if="detailError" class="notice-box notice-box--error">
      <strong>{{ detailError }}</strong>
      <div>
        <button type="button" class="btn-secondary" @click="initDetail">{{ t('retry') }}</button>
      </div>
    </div>

    <template v-else-if="server">
      <!-- 顶部节点摘要 -->
      <section class="hero card-surface">
        <div class="hero-left">
          <div class="hero-title-row">
            <img
              v-if="flagUrl"
              :src="flagUrl"
              :alt="regionTitle"
              :title="regionTitle"
              class="flag-icon"
              @error="flagFailed = true"
            />
            <span v-else class="flag-fallback" :title="regionTitle" aria-hidden="true">🏳️</span>
            <h1 class="hero-name">{{ server.name || server.id }}</h1>
            <span class="status-badge" :class="online ? 'is-online' : 'is-offline'">
              {{ online ? t('online') : t('offline') }}
            </span>
          </div>
          <div class="hero-meta">
            <span v-if="osUrl" class="hero-os">
              <img :src="osUrl" :alt="osName" class="os-icon" @error="osFailed = true" />
              {{ server.os || osName }}
            </span>
            <span v-if="server.arch" class="meta-chip">{{ server.arch }}</span>
            <span v-if="server.server_group" class="meta-chip">{{ server.server_group }}</span>
            <span v-for="tag in tags" :key="tag" class="tag-pill">{{ tag }}</span>
          </div>
        </div>

        <div class="hero-right tabular">
          <div class="hero-kv">
            <span class="kv-k">{{ t('uptime') }}</span>
            <span class="kv-v">{{ online ? formatUptime(server.boot_time, state.lang) : '--' }}</span>
          </div>
          <div v-if="priceText" class="hero-kv">
            <span class="kv-k">{{ t('billing') }}</span>
            <span class="kv-v">{{ priceText }}</span>
          </div>
          <div v-if="expireInfo" class="hero-kv">
            <span class="kv-k">{{ t('expire') }}</span>
            <span class="kv-v" :class="`tone-${expireInfo.tone}`" :title="expireInfo.label">
              {{ expireInfo.date }}
            </span>
          </div>
        </div>
      </section>

      <!-- 核心指标 -->
      <section class="overview-grid">
        <div class="ov-card card-surface">
          <div class="ov-top">
            <span class="ov-label">{{ t('cpu') }}</span>
            <span class="ov-val tabular">{{ online ? `${cpuPct.toFixed(1)}%` : '--' }}</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" :style="{ width: `${cpuPct}%`, background: 'var(--bar-cpu)' }"></div>
          </div>
          <div class="ov-sub tabular">{{ server.cpu_cores ? `${server.cpu_cores} ${t('cores')}` : '--' }} · {{ server.load_avg || '--' }}</div>
        </div>

        <div class="ov-card card-surface">
          <div class="ov-top">
            <span class="ov-label">{{ t('memory') }}</span>
            <span class="ov-val tabular">{{ online ? `${ramPct.toFixed(1)}%` : '--' }}</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" :style="{ width: `${ramPct}%`, background: 'var(--bar-ram)' }"></div>
          </div>
          <div class="ov-sub tabular">
            {{ formatMemoryMb(server.ram_used) }} / {{ formatMemoryMb(server.ram_total) }}
            <template v-if="Number(server.swap_total) > 0">
              · Swap {{ swapPct.toFixed(0) }}%
            </template>
          </div>
        </div>

        <div class="ov-card card-surface">
          <div class="ov-top">
            <span class="ov-label">{{ t('disk') }}</span>
            <span class="ov-val tabular">{{ `${diskPct.toFixed(1)}%` }}</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" :style="{ width: `${diskPct}%`, background: 'var(--bar-disk)' }"></div>
          </div>
          <div class="ov-sub tabular">
            {{ formatMemoryMb(server.disk_used) }} / {{ formatMemoryMb(server.disk_total) }}
          </div>
        </div>

        <div class="ov-card card-surface">
          <div class="ov-top">
            <span class="ov-label">{{ t('network') }}</span>
            <span class="ov-val ov-val--sm tabular">
              <span class="ov-speed"><NetArrow dir="down" />{{ online ? formatSpeed(server.net_in_speed) : '--' }}</span>
              <span class="ov-speed"><NetArrow dir="up" />{{ online ? formatSpeed(server.net_out_speed) : '--' }}</span>
            </span>
          </div>
          <div v-if="quota" class="progress-track">
            <div class="progress-fill" :style="{ width: `${quota.percent}%`, background: quota.percent >= 90 ? 'var(--bar-danger)' : quota.percent >= 75 ? 'var(--bar-warn)' : 'var(--bar-traffic)' }"></div>
          </div>
          <div v-else class="progress-track progress-track--dual">
            <span v-if="flowSummary.rxPercent > 0" class="dual-seg dual-seg--rx" :style="{ width: `${flowSummary.rxPercent}%` }"></span>
            <span v-if="flowSummary.txPercent > 0" class="dual-seg dual-seg--tx" :style="{ width: `${flowSummary.txPercent}%` }"></span>
          </div>
          <div v-if="quota" class="ov-sub ov-sub--split tabular">
            <span class="truncate">{{ t('trafficMonthly') }} {{ formatBytes(quota.usedBytes) }} / {{ formatBytes(quota.limitBytes, 0) }} ({{ quota.percent.toFixed(1) }}%)</span>
            <span class="ov-sub-flow" :title="`${t('rxLabel')} ${formatBytes(server.net_rx)} · ${t('txLabel')} ${formatBytes(server.net_tx)}`">
              <span class="ov-flow-item"><NetArrow dir="down" muted />{{ formatBytes(server.net_rx, 0) }}</span>
              <span class="ov-flow-item"><NetArrow dir="up" muted />{{ formatBytes(server.net_tx, 0) }}</span>
            </span>
          </div>
          <div v-else class="ov-sub ov-sub--split tabular">
            <span class="truncate">{{ t('unlimitedTraffic') }}</span>
            <span class="ov-sub-flow">
              <span class="ov-flow-item"><NetArrow dir="down" muted />{{ formatBytes(flowSummary.rxBytes, 0) }}</span>
              <span class="ov-flow-item"><NetArrow dir="up" muted />{{ formatBytes(flowSummary.txBytes, 0) }}</span>
            </span>
          </div>
        </div>
      </section>

      <!-- 全量延迟线路详情 -->
      <section v-if="allLatencyItems.length > 0" class="panel card-surface">
        <div class="panel-head">
          <h2 class="panel-title">{{ t('latency') }} &amp; {{ t('loss') }}</h2>
        </div>
        <div class="probe-grid">
          <div v-for="item in allLatencyItems" :key="item.key" class="probe-card">
            <div class="probe-head">
              <i class="probe-dot" :style="{ background: item.color }"></i>
              <span class="probe-name">{{ item.label }}</span>
            </div>
            <div class="probe-metrics tabular">
              <span class="probe-ping" :class="`level-${item.level}`">
                {{ item.pingState === 'timeout' ? t('timeout') : item.pingState === 'ok' ? `${Math.round(item.pingValue)} ms` : '--' }}
              </span>
              <span v-if="item.lossState !== 'disabled'" class="probe-loss" :class="{ 'is-warn': item.lossValue > 0 || item.lossState === 'timeout' }">
                {{ t('loss') }}:
                {{ item.lossState === 'timeout' ? t('timeout') : `${item.lossValue.toFixed(item.lossValue % 1 === 0 ? 0 : 1)}%` }}
              </span>
            </div>
          </div>
        </div>
      </section>

      <!-- 系统信息 + 可选 GPU / 磁盘 IO -->
      <section class="info-split">
        <div class="panel card-surface">
          <h2 class="panel-title">{{ t('systemInfo') }}</h2>
          <dl class="info-list tabular">
            <div><dt>{{ t('cpuModel') }}</dt><dd>{{ server.cpu_info || '--' }}</dd></div>
            <div><dt>{{ t('kernel') }}</dt><dd>{{ server.kernel_version || '--' }}</dd></div>
            <div><dt>{{ t('networkStack') }}</dt><dd>{{ ipStackText }}</dd></div>
            <div><dt>{{ t('processes') }}</dt><dd>{{ server.processes ?? '--' }}</dd></div>
            <div><dt>{{ t('connections') }}</dt><dd>TCP {{ server.tcp_conn ?? 0 }} / UDP {{ server.udp_conn ?? 0 }}</dd></div>
            <div><dt>{{ t('lastUpdated') }}</dt><dd>{{ formatDateTime(server.last_updated) }}</dd></div>
          </dl>
        </div>

        <div v-if="showDiskIo || gpuList.length > 0" class="side-panels">
          <div v-if="showDiskIo" class="panel card-surface">
            <h2 class="panel-title">{{ t('diskIo') }}</h2>
            <dl class="info-list tabular">
              <div><dt>{{ t('diskRead') }}</dt><dd>{{ formatSpeed(server.disk.read_bps) }}</dd></div>
              <div><dt>{{ t('diskWrite') }}</dt><dd>{{ formatSpeed(server.disk.write_bps) }}</dd></div>
              <div><dt>{{ t('diskReadIops') }}</dt><dd>{{ server.disk.read_iops ?? 0 }} IOPS</dd></div>
              <div><dt>{{ t('diskWriteIops') }}</dt><dd>{{ server.disk.write_iops ?? 0 }} IOPS</dd></div>
              <div><dt>{{ t('diskAwait') }}</dt><dd>{{ Number(server.disk.await_ms || 0).toFixed(1) }} ms</dd></div>
              <div><dt>{{ t('diskUtil') }}</dt><dd>{{ Number(server.disk.util || 0).toFixed(1) }}%</dd></div>
            </dl>
          </div>

          <div v-if="gpuList.length > 0" class="panel card-surface">
            <h2 class="panel-title">{{ t('gpu') }}</h2>
            <div class="gpu-list">
              <div v-for="g in gpuList" :key="g.id" class="gpu-item">
                <div class="gpu-top">
                  <span class="truncate">{{ g.name }}</span>
                  <span class="tabular">{{ g.info === null ? '--' : `${Number(g.info).toFixed(1)}%` }}</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill" :style="{ width: `${Math.max(0, Math.min(100, Number(g.info) || 0))}%`, background: '#7C3AED' }"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 历史曲线区（严格复用 /api/history/all） -->
      <section class="panel card-surface">
        <div class="panel-head panel-head--wrap">
          <h2 class="panel-title">{{ t('historyCharts') }}</h2>
          <div class="range-switch">
            <button
              v-for="opt in rangeOptions"
              :key="opt.value"
              type="button"
              class="range-btn"
              :class="{ 'is-active': selectedHours === opt.value }"
              :disabled="historyLoading"
              @click="loadHistory(opt.value)"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <div v-if="historyNeedAuth" class="notice-box notice-box--warn history-notice">
          <span>{{ t('historyAuthRequired') }}</span>
          <a :href="adminUrl" class="btn-secondary">{{ t('goAdminLogin') }}</a>
        </div>
        <div v-else-if="historyError" class="notice-box notice-box--error history-notice">
          <span>{{ historyError }}</span>
        </div>
        <div v-else-if="historyLoading && historyRows.length === 0" class="history-empty">{{ t('loading') }}</div>
        <div v-else-if="historyRows.length === 0" class="history-empty">{{ t('historyEmpty') }}</div>

        <div v-else class="charts-grid">
          <div class="chart-card">
            <div class="chart-head">
              <h3 class="chart-title">{{ t('cpu') }} &amp; {{ t('memory') }} (%)</h3>
            </div>
            <MetricChart :labels="cpuRamLabels" :datasets="cpuRamDatasets" unit="%" :y-min="0" :y-max="100" />
          </div>

          <div v-if="hasHistoryDiskIo" class="chart-card">
            <div class="chart-head">
              <h3 class="chart-title">{{ t('diskIo') }}</h3>
            </div>
            <MetricChart :labels="diskIoLabels" :datasets="diskIoDatasets" :value-formatter="formatSpeed" />
          </div>

          <div class="chart-card">
            <div class="chart-head">
              <h3 class="chart-title">{{ t('network') }}</h3>
            </div>
            <MetricChart :labels="netLabels" :datasets="netDatasets" :value-formatter="formatSpeed" />
          </div>

          <div class="chart-card">
            <div class="chart-head">
              <h3 class="chart-title">{{ t('latency') }} / {{ t('loss') }}</h3>
              <div class="sub-tabs">
                <button
                  type="button"
                  class="sub-tab"
                  :class="{ 'is-active': latencyChartTab === 'ping' }"
                  @click="latencyChartTab = 'ping'"
                >
                  {{ t('latencyTab') }} (ms)
                </button>
                <button
                  type="button"
                  class="sub-tab"
                  :class="{ 'is-active': latencyChartTab === 'loss' }"
                  @click="latencyChartTab = 'loss'"
                >
                  {{ t('lossTab') }} (%)
                </button>
              </div>
            </div>
            <MetricChart
              v-if="latencyDatasets.length > 0"
              :labels="latencyLabels"
              :datasets="latencyDatasets"
              :unit="latencyChartTab === 'ping' ? ' ms' : '%'"
              :y-min="0"
              :y-max="latencyChartTab === 'loss' ? 100 : undefined"
            />
            <div v-else class="history-empty history-empty--sm">{{ t('noLatencyData') }}</div>
          </div>

          <div v-if="gpuDatasets.length > 0" class="chart-card">
            <div class="chart-head">
              <h3 class="chart-title">{{ t('gpu') }} (%)</h3>
            </div>
            <MetricChart :labels="gpuLabels" :datasets="gpuDatasets" unit="%" :y-min="0" :y-max="100" />
          </div>
        </div>
      </section>
    </template>
  </main>
</template>

<style scoped>
.detail-nav {
  margin-bottom: 10px;
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  padding: 6px 10px 6px 6px;
  border-radius: 9px;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.back-link:hover {
  background: var(--bg-inset);
  color: var(--text-primary);
}

.detail-loading {
  padding: 60px 20px;
  text-align: center;
  color: var(--text-muted);
}

.hero {
  padding: 18px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.hero-left {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.hero-title-row {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
}

.flag-icon {
  width: 24px;
  height: 16px;
  border-radius: 3px;
  object-fit: cover;
  box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.08);
}

.flag-fallback {
  font-size: 16px;
  line-height: 1;
}

.hero-name {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.status-badge {
  font-size: 11px;
  font-weight: 500;
  padding: 2px 8px;
  border-radius: 999px;
}

.status-badge.is-online {
  color: var(--lat-good);
  background: var(--status-online-soft);
}

.status-badge.is-offline {
  color: var(--status-offline-text);
  background: var(--status-offline-soft);
}

.hero-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12.5px;
  color: var(--text-secondary);
}

.hero-os {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.os-icon {
  width: 15px;
  height: 15px;
  object-fit: contain;
  display: block;
}

.meta-chip,
.tag-pill {
  font-size: 11.5px;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--bg-inset);
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
}

.hero-right {
  display: flex;
  gap: 20px;
  flex-wrap: wrap;
}

.hero-kv {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.kv-k {
  font-size: 11px;
  color: var(--text-muted);
}

.kv-v {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.kv-v.tone-warn { color: var(--lat-warn); }
.kv-v.tone-danger { color: var(--lat-bad); }

.overview-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  align-items: stretch;
  gap: 12px;
  margin-bottom: 12px;
}

.ov-card {
  padding: 15px 17px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  height: 100%;
}

.ov-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 24px;
}

.ov-label {
  font-size: 12px;
  color: var(--text-muted);
  font-weight: 500;
}

.ov-val {
  font-size: 17px;
  line-height: 1;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
}

.ov-val--sm {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.ov-speed {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.ov-sub {
  font-size: 11.5px;
  line-height: 1.4;
  min-height: 16px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ov-sub--split {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ov-sub-flow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.ov-flow-item {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.progress-track--dual {
  display: flex;
  align-items: stretch;
}

.dual-seg {
  height: 100%;
  transition: width 0.28s ease;
}

.dual-seg--rx {
  background: var(--bar-rx);
}

.dual-seg--tx {
  background: var(--bar-tx);
}

.panel {
  padding: 16px 18px;
  margin-bottom: 12px;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.panel-head--wrap {
  flex-wrap: wrap;
}

.panel-title {
  margin: 0 0 12px;
  font-size: 14.5px;
  font-weight: 600;
  color: var(--text-primary);
}

.panel-head .panel-title {
  margin: 0;
}

.probe-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 10px;
}

.probe-card {
  padding: 11px 13px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  background: var(--bg-card);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.probe-head {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: var(--text-secondary);
}

.probe-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.probe-metrics {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.probe-ping {
  font-size: 15px;
  font-weight: 600;
}

.probe-ping.level-good { color: var(--lat-good-text); }
.probe-ping.level-fair { color: var(--lat-fair-text); }
.probe-ping.level-high { color: var(--lat-high-text); }
.probe-ping.level-bad { color: var(--lat-bad-text); }
.probe-ping.level-timeout { color: var(--lat-timeout); font-size: 13px; }

.probe-loss {
  font-size: 11.5px;
  color: var(--text-muted);
}

.probe-loss.is-warn {
  color: var(--lat-bad);
  font-weight: 500;
}

.info-split {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 12px;
  align-items: stretch;
  margin-bottom: 12px;
}

.info-split .panel {
  margin-bottom: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.side-panels {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
}

.side-panels > .panel {
  flex: 1;
  height: auto;
}

.info-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.info-list > div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 12.5px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border-subtle);
}

.info-list > div:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.info-list dt {
  color: var(--text-muted);
  flex-shrink: 0;
}

.info-list dd {
  margin: 0;
  color: var(--text-primary);
  text-align: right;
  word-break: break-word;
}

.gpu-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.gpu-top {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  font-size: 12.5px;
  margin-bottom: 5px;
}

.range-switch {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 3px;
  border-radius: 10px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-inset);
}

.range-btn {
  height: 26px;
  padding: 0 9px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--text-muted);
  font-size: 11.5px;
  font-weight: 500;
}

.range-btn:hover:not(:disabled) {
  color: var(--text-primary);
}

.range-btn.is-active {
  background: var(--bg-card);
  color: var(--text-primary);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
}

.history-notice {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  font-size: 13px;
}

.history-empty {
  padding: 48px 16px;
  text-align: center;
  color: var(--text-muted);
  font-size: 13px;
}

.history-empty--sm {
  padding: 32px 16px;
}

.charts-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.chart-card {
  padding: 14px 16px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  background: var(--bg-card);
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.chart-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 28px;
  margin-bottom: 10px;
}

.chart-title {
  margin: 0;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-secondary);
}

.sub-tabs {
  display: inline-flex;
  gap: 3px;
  padding: 2px;
  border-radius: 8px;
  background: var(--bg-inset);
}

.sub-tab {
  height: 24px;
  padding: 0 9px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--text-muted);
  font-size: 11.5px;
  font-weight: 500;
}

.sub-tab.is-active {
  background: var(--bg-card);
  color: var(--text-primary);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
}

@media (max-width: 1280px) {
  .ov-val {
    font-size: 15px;
  }
}

@media (max-width: 1120px) {
  .ov-val {
    font-size: 14px;
  }

  .ov-val--sm {
    gap: 6px;
  }
}

@media (max-width: 960px) {
  .overview-grid,
  .charts-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .ov-val {
    font-size: 16px;
  }

  .ov-val--sm {
    gap: 8px;
  }
}

@media (max-width: 680px) {
  .overview-grid,
  .charts-grid {
    grid-template-columns: 1fr;
  }

  .hero {
    padding: 16px;
  }
}

@media (max-width: 520px) {
  .ov-val {
    font-size: 15px;
  }
}
</style>
