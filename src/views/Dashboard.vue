<script setup>
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useAppState } from '@/composables/useAppState.js'
import { useVisibilityWs } from '@/composables/useVisibilityWs.js'
import StatsStrip from '@/components/StatsStrip.vue'
import ServerCard from '@/components/ServerCard.vue'
import WsTimeoutBanner from '@/components/WsTimeoutBanner.vue'
import { createLiveSocket, fetchServersAll } from '@/utils/api.js'
import { TIME } from '@/utils/constants.js'
import { isServerOnline, mergeServerMetrics, parseTags } from '@/utils/format.js'
import { getFlagUrl, getRegionDisplayName } from '@/utils/osIcon.js'
import {
  calculateTotalRemainingValueCny,
  fetchExchangeRates,
  getInitialExchangeRates
} from '@/utils/valuation.js'

const { state, t } = useAppState()

const loading = ref(true)
const servers = ref([])
const sysConfig = ref({
  show_price: true,
  show_expire: true,
  show_tf: true,
  show_three_net_details: false
})
const stats = reactive({
  total: 0,
  online: 0,
  offline: 0,
  globalSpeedIn: 0,
  globalSpeedOut: 0,
  globalNetRx: 0,
  globalNetTx: 0
})
const regionStats = ref({})
const selectedRegion = ref('__ALL__')
const failedFilterFlags = reactive({})
const loadError = ref('')
const corsErrorSites = ref([])
const wsTimedOut = ref(false)
const timeoutDismissed = ref(false)
const rateState = ref(getInitialExchangeRates())

// 内存中维护的非响应式增量缓冲，保证首页每秒最多触发一次响应式更新
let serversByApi = {}
let sockets = []
let pendingBuffer = new Map()
let flushTimer = null
let baselineNetOffset = { rx: 0, tx: 0 }
let baselineTotal = 0
let unmounted = false

const gridColsClass = computed(() => {
  const c = Number(state.cardColumns)
  if (c === 2) return 'grid-2col'
  if (c === 3) return 'grid-3col'
  return 'grid-4col'
})

const valuation = computed(() => {
  if (sysConfig.value.show_price === false) {
    return {
      hidden: true,
      totalCny: 0,
      totalUsd: 0,
      countedNodes: 0,
      usedCurrencies: [],
      missingCurrencies: [],
      rateDate: '',
      rateSource: 'fallback'
    }
  }
  return calculateTotalRemainingValueCny(servers.value, rateState.value)
})

const getFilterFlagUrl = (code) => (failedFilterFlags[code] ? '' : getFlagUrl(code))
const markFilterFlagFailed = (code) => {
  failedFilterFlags[code] = true
}

const regions = computed(() => {
  return Object.entries(regionStats.value)
    .filter(([code, count]) => code && count > 0)
    .sort((a, b) => b[1] - a[1])
})

const filteredServers = computed(() => {
  const q = state.searchQuery.trim().toLowerCase()
  return servers.value.filter((s) => {
    if (selectedRegion.value !== '__ALL__' && String(s.region || '').trim() !== selectedRegion.value) {
      return false
    }
    if (!q) return true
    const hay = [
      s.name,
      s.id,
      s.region,
      s.server_group,
      parseTags(s.tags).join(' ')
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    return hay.includes(q)
  })
})

const flushPendingUpdates = () => {
  flushTimer = null
  if (pendingBuffer.size === 0 || unmounted) return

  const batch = pendingBuffer
  pendingBuffer = new Map()

  const list = servers.value
  const indexById = new Map()
  for (let i = 0; i < list.length; i++) {
    indexById.set(list[i].id, i)
  }

  let touched = false
  for (const [serverId, entry] of batch.entries()) {
    const idx = indexById.get(serverId)
    if (idx === undefined) continue
    const nextItem = { ...list[idx] }
    mergeServerMetrics(nextItem, entry.data, entry.receiveTs)
    list[idx] = nextItem
    touched = true
  }

  if (touched) {
    const now = Date.now()
    let online = 0
    let speedIn = 0
    let speedOut = 0
    let sumRx = 0
    let sumTx = 0
    for (const s of list) {
      sumRx += Number(s.net_rx) || 0
      sumTx += Number(s.net_tx) || 0
      if (isServerOnline(s, now)) {
        online += 1
        speedIn += Number(s.net_in_speed) || 0
        speedOut += Number(s.net_out_speed) || 0
      }
    }
    stats.online = online
    stats.total = baselineTotal || list.length
    stats.offline = Math.max(0, stats.total - online)
    stats.globalSpeedIn = speedIn
    stats.globalSpeedOut = speedOut
    stats.globalNetRx = sumRx + baselineNetOffset.rx
    stats.globalNetTx = sumTx + baselineNetOffset.tx
  }
}

const queueBatchSamples = (extracted) => {
  for (const item of extracted) {
    let entry = pendingBuffer.get(item.serverId)
    if (!entry) {
      entry = { data: {}, receiveTs: item.receiveTs }
      pendingBuffer.set(item.serverId, entry)
    }
    entry.receiveTs = item.receiveTs
    for (const sample of item.samples) {
      for (const [k, v] of Object.entries(sample.data)) {
        if (v !== undefined) {
          entry.data[k] = v
        }
      }
    }
  }
  if (!flushTimer) {
    flushTimer = setTimeout(flushPendingUpdates, TIME.DASHBOARD_FLUSH_MS)
  }
}

const closeSockets = () => {
  if (flushTimer) {
    clearTimeout(flushTimer)
    flushTimer = null
  }
  pendingBuffer.clear()
  for (const s of sockets) {
    s.close()
  }
  sockets = []
}

const connectSockets = () => {
  closeSockets()
  if (wsTimedOut.value || unmounted) return

  const entries = Object.entries(serversByApi).filter(([, ids]) => Array.isArray(ids) && ids.length > 0)
  if (entries.length === 0) return

  const timeoutMinutes = state.config.frontend_ws_timeout_minutes || 0

  for (const [idxStr, ids] of entries) {
    const apiIndex = Number(idxStr)
    const sock = createLiveSocket({
      subscribe: 'all',
      apiIndex,
      serverIds: ids,
      timeoutMinutes,
      onBatchSamples: queueBatchSamples,
      onTimeout() {
        wsTimedOut.value = true
        timeoutDismissed.value = false
        closeSockets()
      }
    })
    sockets.push(sock)
  }
}

const loadDashboardData = async (isResume = false) => {
  if (!isResume) {
    loading.value = true
    loadError.value = ''
    corsErrorSites.value = []
  }

  const result = await fetchServersAll()
  if (unmounted) return

  corsErrorSites.value = result.corsErrorSites
  if (!result.hasSuccess) {
    loadError.value = result.failedSites[0]?.error || t('loadError')
    loading.value = false
    return
  }

  loadError.value = ''
  serversByApi = result.serversByApi
  servers.value = result.servers
  sysConfig.value = result.sysConfig
  regionStats.value = result.regionStats

  baselineTotal = Number(result.stats.total) || result.servers.length
  let listRx = 0
  let listTx = 0
  for (const s of result.servers) {
    listRx += Number(s.net_rx) || 0
    listTx += Number(s.net_tx) || 0
  }
  baselineNetOffset = {
    rx: Math.max(0, (Number(result.stats.globalNetRx) || 0) - listRx),
    tx: Math.max(0, (Number(result.stats.globalNetTx) || 0) - listTx)
  }

  stats.total = result.stats.total
  stats.online = result.stats.online
  stats.offline = result.stats.offline
  stats.globalSpeedIn = result.stats.globalSpeedIn
  stats.globalSpeedOut = result.stats.globalSpeedOut
  stats.globalNetRx = result.stats.globalNetRx
  stats.globalNetTx = result.stats.globalNetTx

  loading.value = false

  if (result.sysConfig.show_price !== false && (!isResume || rateState.value.source === 'fallback')) {
    const { usedCurrencies } = calculateTotalRemainingValueCny(result.servers, rateState.value)
    fetchExchangeRates(usedCurrencies).then((nextRates) => {
      if (!unmounted && nextRates) {
        rateState.value = nextRates
      }
    })
  }
}

const resumeFromTimeout = async () => {
  wsTimedOut.value = false
  timeoutDismissed.value = false
  await loadDashboardData(true)
  connectSockets()
}

const dismissTimeout = () => {
  timeoutDismissed.value = true
}

const retryLoad = async () => {
  await loadDashboardData(false)
  if (!loadError.value && !wsTimedOut.value) {
    connectSockets()
  }
}

useVisibilityWs({
  onHide() {
    closeSockets()
  },
  async onResume() {
    if (wsTimedOut.value) return
    await loadDashboardData(true)
    if (!unmounted && document.visibilityState === 'visible' && !wsTimedOut.value && !loadError.value) {
      connectSockets()
    }
  }
})

onMounted(async () => {
  await loadDashboardData(false)
  if (!unmounted && !loadError.value && document.visibilityState === 'visible') {
    connectSockets()
  }
})

onUnmounted(() => {
  unmounted = true
  closeSockets()
})
</script>

<template>
  <main class="page-container">
    <WsTimeoutBanner
      :visible="wsTimedOut && !timeoutDismissed"
      @resume="resumeFromTimeout"
      @dismiss="dismissTimeout"
    />

    <div v-if="corsErrorSites.length > 0" class="notice-box notice-box--warn cors-notice">
      <strong>{{ t('corsHint') }}</strong>
      <span class="muted">{{ corsErrorSites.join(', ') }}</span>
    </div>

    <div v-if="loadError" class="notice-box notice-box--error">
      <strong>{{ t('loadError') }}</strong>
      <span class="muted">{{ loadError }}</span>
      <div>
        <button type="button" class="btn-secondary" @click="retryLoad">{{ t('retry') }}</button>
      </div>
    </div>

    <template v-else>
      <StatsStrip :stats="stats" :valuation="valuation" />

      <div v-if="loading" class="filter-bar" aria-hidden="true">
        <div class="filter-pills">
          <div class="skeleton-pill skeleton-pill--all"></div>
          <div v-for="n in 3" :key="n" class="skeleton-pill"></div>
        </div>
      </div>

      <div v-else-if="regions.length > 1" class="filter-bar">
        <div class="filter-pills">
          <button
            type="button"
            class="pill-btn"
            :class="{ 'is-active': selectedRegion === '__ALL__' }"
            @click="selectedRegion = '__ALL__'"
          >
            {{ t('allGroups') }}
          </button>
          <button
            v-for="[code, count] in regions"
            :key="code"
            type="button"
            class="pill-btn pill-btn--flag tabular"
            :class="{ 'is-active': selectedRegion === code }"
            :title="getRegionDisplayName(code, state.lang)"
            :aria-label="`${getRegionDisplayName(code, state.lang)} (${count})`"
            @click="selectedRegion = code"
          >
            <img
              v-if="getFilterFlagUrl(code)"
              :src="getFilterFlagUrl(code)"
              :alt="getRegionDisplayName(code, state.lang)"
              class="filter-flag"
              loading="lazy"
              @error="markFilterFlagFailed(code)"
            />
            <span v-else class="filter-flag-fallback" aria-hidden="true">🏳️</span>
            <em>{{ count }}</em>
          </button>
        </div>
      </div>

      <div v-if="loading" class="skeleton-grid" :class="gridColsClass" aria-hidden="true">
        <div v-for="n in 8" :key="n" class="skeleton-card card-surface"></div>
      </div>

      <div v-else-if="filteredServers.length === 0" class="empty-state card-surface">
        {{ servers.length === 0 ? t('noServers') : t('noMatchedServers') }}
      </div>

      <div v-else class="server-grid" :class="gridColsClass">
        <ServerCard
          v-for="item in filteredServers"
          :key="`${item.apiIndex || 0}:${item.id}`"
          :server="item"
          :card-columns="state.cardColumns"
          :sys-config="sysConfig"
          :show-blocks="state.showLatencyBlocks"
          :max-latency-items="state.maxLatencyItems"
          :threshold-mode="state.latencyThresholdMode"
        />
      </div>
    </template>
  </main>
</template>

<style scoped>
.cors-notice {
  margin-bottom: 14px;
  font-size: 12.5px;
}

.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.filter-pills {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.pill-btn {
  height: 28px;
  padding: 0 11px;
  border-radius: 999px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-card);
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 500;
  transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease;
}

.pill-btn.is-active:focus-visible {
  box-shadow: inset 0 0 0 0.5px var(--accent), 0 0 0 2px var(--border-strong);
}

.pill-btn:hover {
  border-color: var(--border-strong);
  color: var(--text-primary);
}

.pill-btn.is-active {
  background: var(--bg-card);
  border-color: var(--accent);
  color: var(--text-primary);
  font-weight: 600;
  box-shadow: inset 0 0 0 0.5px var(--accent);
}

.pill-btn.is-active em {
  opacity: 0.9;
}

.pill-btn--flag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0 9px;
}

.filter-flag {
  width: 17px;
  height: 12px;
  border-radius: 2px;
  object-fit: cover;
  flex-shrink: 0;
  box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.1);
}

.filter-flag-fallback {
  font-size: 12px;
  line-height: 1;
}

.pill-btn em {
  font-style: normal;
  opacity: 0.7;
  font-size: 12px;
}

.server-grid,
.skeleton-grid {
  display: grid;
  gap: 11px;
  align-items: stretch;
}

.grid-4col {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.grid-3col {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.grid-2col {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.skeleton-pill {
  height: 28px;
  width: 52px;
  border-radius: 999px;
  border: 1px solid var(--border-subtle);
  background: linear-gradient(90deg, var(--bg-card) 25%, var(--bg-inset) 50%, var(--bg-card) 75%);
  background-size: 200% 100%;
  animation: shimmer 1.2s ease-in-out infinite;
}

.skeleton-pill--all {
  width: 48px;
}

.skeleton-card {
  height: 328px;
  border-radius: 14px;
  background: linear-gradient(90deg, var(--bg-card) 25%, var(--bg-inset) 50%, var(--bg-card) 75%);
  background-size: 200% 100%;
  animation: shimmer 1.2s ease-in-out infinite;
}

.grid-2col .skeleton-card {
  height: 354px;
}

@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.empty-state {
  padding: 56px 24px;
  text-align: center;
  color: var(--text-muted);
  font-size: 14px;
}

@media (max-width: 1120px) {
  .grid-4col {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 1024px) {
  .grid-3col {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 860px) {
  .grid-4col {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 767px) {
  .grid-2col {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 580px) {
  .grid-3col,
  .grid-4col {
    grid-template-columns: 1fr;
  }
}
</style>
