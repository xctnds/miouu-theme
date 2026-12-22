<script setup>
import { computed, ref, watch } from 'vue'
import { useAppState } from '@/composables/useAppState.js'
import LatencyBlocks from './LatencyBlocks.vue'
import NetArrow from './NetArrow.vue'
import {
  formatBytes,
  formatMemoryMb,
  formatPercent,
  formatPrice,
  formatSpeed,
  formatUptime,
  getExpireInfo,
  getTrafficFlowSummary,
  isEnabledFlag,
  isServerOnline,
  parseTags,
  parseTrafficQuota
} from '@/utils/format.js'
import { getServerLatencyItems } from '@/utils/latency.js'
import { getFlagUrl, getOsDisplayName, getOsIconUrl, getRegionDisplayName } from '@/utils/osIcon.js'

const props = defineProps({
  server: {
    type: Object,
    required: true
  },
  cardColumns: {
    type: Number,
    default: 4
  },
  sysConfig: {
    type: Object,
    default: () => ({})
  },
  showBlocks: {
    type: Boolean,
    default: true
  },
  maxLatencyItems: {
    type: Number,
    default: 4
  },
  thresholdMode: {
    type: String,
    default: 'regional'
  }
})

const { state, t } = useAppState()
const flagFailed = ref(false)
const osFailed = ref(false)

watch(
  () => props.server.region,
  () => {
    flagFailed.value = false
  }
)

watch(
  () => props.server.os,
  () => {
    osFailed.value = false
  }
)

const online = computed(() => isServerOnline(props.server))
const isWideCard = computed(() => Number(props.cardColumns) === 2)

const regionTitle = computed(() => getRegionDisplayName(props.server.region, state.lang))
const flagUrl = computed(() => (flagFailed.value ? '' : getFlagUrl(props.server.region)))
const osUrl = computed(() => (osFailed.value ? '' : getOsIconUrl(props.server.os)))
const osName = computed(() => getOsDisplayName(props.server.os))

const cpuPct = computed(() => {
  if (!online.value) return 0
  const val = Number(props.server.cpu)
  return Number.isFinite(val) ? Math.max(0, Math.min(100, val)) : 0
})
const ramPct = computed(() => (online.value ? formatPercent(props.server.ram_used, props.server.ram_total) : 0))
const diskPct = computed(() => (online.value ? formatPercent(props.server.disk_used, props.server.disk_total) : 0))

const barToneColor = (pct, defaultVar) => {
  if (pct >= 90) return 'var(--bar-danger)'
  if (pct >= 75) return 'var(--bar-warn)'
  return defaultVar
}

const showTrafficRow = computed(() => props.sysConfig?.show_tf !== false)
const quota = computed(() => (showTrafficRow.value ? parseTrafficQuota(props.server) : null))
const flowSummary = computed(() => getTrafficFlowSummary(props.server))

const hasAnyLatency = computed(
  () =>
    getServerLatencyItems(props.server, state.config, state.lang, 1, props.thresholdMode).length > 0
)

const ipStackText = computed(() => {
  const v4 = isEnabledFlag(props.server.ip_v4)
  const v6 = isEnabledFlag(props.server.ip_v6)
  if (v4 && v6) return 'v4/v6'
  if (v4) return 'v4'
  if (v6) return 'v6'
  return ''
})

const specText = computed(() => {
  const parts = []
  if (props.server.cpu_cores) parts.push(`${props.server.cpu_cores}C`)
  if (props.server.ram_total) parts.push(formatMemoryMb(props.server.ram_total, true))
  if (props.server.disk_total) parts.push(formatMemoryMb(props.server.disk_total, true))
  return parts.join(' · ')
})

const tags = computed(() => parseTags(props.server.tags).slice(0, 3))
const priceText = computed(() => (props.sysConfig?.show_price !== false ? formatPrice(props.server, state.lang) : ''))
const expireInfo = computed(() => (props.sysConfig?.show_expire !== false ? getExpireInfo(props.server, state.lang) : null))
const hasFooter = computed(() => Boolean(priceText.value || expireInfo.value))

const trafficDetailText = computed(() => {
  if (quota.value) {
    return `${formatBytes(quota.value.usedBytes, 0)} / ${formatBytes(quota.value.limitBytes, 0)}`
  }
  return `↓${formatBytes(flowSummary.value.rxBytes, 0)} ↑${formatBytes(flowSummary.value.txBytes, 0)}`
})

const detailRoute = computed(() => {
  const query = props.server.apiIndex ? { api: String(props.server.apiIndex) } : undefined
  return { name: 'server-detail', params: { id: props.server.id }, query }
})
</script>

<template>
  <router-link
    :to="detailRoute"
    class="server-card card-surface"
    :class="[{ 'is-wide': isWideCard, 'is-offline': !online }]"
  >
    <!-- 顶部栏：旗帜 + 节点名 + 右上角系统图标 -->
    <div class="card-head">
      <div class="card-title-group">
        <img
          v-if="flagUrl"
          :src="flagUrl"
          :alt="regionTitle"
          :title="regionTitle"
          class="flag-icon"
          loading="lazy"
          @error="flagFailed = true"
        />
        <span v-else class="flag-fallback" :title="regionTitle" aria-hidden="true">🏳️</span>
        <span class="server-name truncate">{{ server.name || server.id }}</span>
        <span v-if="!online" class="status-badge is-offline">
          <i class="offline-badge-dot" aria-hidden="true"></i>
          {{ t('offline') }}
        </span>
        <div v-if="isWideCard && tags.length > 0" class="tag-row">
          <span v-for="tag in tags" :key="tag" class="tag-pill">{{ tag }}</span>
        </div>
      </div>

      <div class="card-os-group" :title="server.os || osName">
        <img
          v-if="osUrl"
          :src="osUrl"
          :alt="osName"
          :title="server.os || osName"
          class="os-icon"
          loading="lazy"
          @error="osFailed = true"
        />
        <svg
          v-else
          class="os-icon os-icon--fallback"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="7" rx="1.5" />
          <rect x="3" y="13" width="18" height="7" rx="1.5" />
          <circle cx="7" cy="7.5" r="0.8" fill="currentColor" stroke="none" />
          <circle cx="7" cy="16.5" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      </div>
    </div>

    <!-- 规格行（不含字母区域代码） -->
    <div class="spec-row tabular">
      <span class="spec-left truncate">
        <span>{{ specText || '--' }}</span>
        <span v-if="isWideCard && server.arch" class="meta-chip">{{ server.arch }}</span>
        <span v-if="isWideCard && server.load_avg" class="muted">
          {{ t('loadAvg') }} {{ String(server.load_avg).split(' ')[0] }}
        </span>
        <span v-if="isWideCard && online" class="muted">
          {{ formatUptime(server.boot_time, state.lang) }}
        </span>
      </span>
      <span class="spec-right">
        <span v-if="ipStackText" class="meta-chip">{{ ipStackText }}</span>
      </span>
    </div>

    <!-- 统一 4 条进度条：CPU / 内存 / 硬盘 / 流量 -->
    <div class="metric-stack">
      <div class="metric-line">
        <span class="metric-key">{{ t('cpu') }}</span>
        <div class="progress-track">
          <div
            class="progress-fill"
            :style="{ width: `${cpuPct}%`, background: barToneColor(cpuPct, 'var(--bar-cpu)') }"
          ></div>
        </div>
        <span class="metric-pct tabular">{{ online ? `${cpuPct.toFixed(1)}%` : '--' }}</span>
      </div>

      <div class="metric-line">
        <span class="metric-key">{{ t('memory') }}</span>
        <div class="progress-track">
          <div
            class="progress-fill"
            :style="{ width: `${ramPct}%`, background: barToneColor(ramPct, 'var(--bar-ram)') }"
          ></div>
        </div>
        <span class="metric-pct tabular">{{ online ? `${ramPct.toFixed(1)}%` : '--' }}</span>
      </div>

      <div class="metric-line">
        <span class="metric-key">{{ t('disk') }}</span>
        <div class="progress-track">
          <div
            class="progress-fill"
            :style="{ width: `${diskPct}%`, background: barToneColor(diskPct, 'var(--bar-disk)') }"
          ></div>
        </div>
        <span class="metric-pct tabular">{{ online ? `${diskPct.toFixed(1)}%` : '--' }}</span>
      </div>

      <div v-if="showTrafficRow" class="metric-line">
        <span class="metric-key">{{ t('traffic') }}</span>
        <div v-if="quota" class="progress-track" :title="trafficDetailText">
          <div
            class="progress-fill"
            :style="{ width: `${quota.percent}%`, background: barToneColor(quota.percent, 'var(--bar-traffic)') }"
          ></div>
        </div>
        <div v-else class="progress-track progress-track--dual" :title="`${t('unlimitedTraffic')} · ${trafficDetailText}`">
          <span
            v-if="flowSummary.rxPercent > 0"
            class="dual-seg dual-seg--rx"
            :style="{ width: `${flowSummary.rxPercent}%` }"
          ></span>
          <span
            v-if="flowSummary.txPercent > 0"
            class="dual-seg dual-seg--tx"
            :style="{ width: `${flowSummary.txPercent}%` }"
          ></span>
        </div>
        <span class="metric-pct tabular" :class="{ 'is-infinity': !quota }">
          {{ quota ? `${quota.percent.toFixed(1)}%` : '∞' }}
        </span>
      </div>
    </div>

    <!-- 网速与流量明细 -->
    <div class="net-row tabular">
      <div class="net-speeds">
        <span class="speed-item">
          <NetArrow dir="down" />{{ online ? formatSpeed(server.net_in_speed) : '--' }}
        </span>
        <span class="speed-item">
          <NetArrow dir="up" />{{ online ? formatSpeed(server.net_out_speed) : '--' }}
        </span>
      </div>
      <span v-if="quota" class="net-total muted truncate" :title="trafficDetailText">{{ trafficDetailText }}</span>
      <span v-else class="net-total net-total--dual muted" :title="trafficDetailText">
        <span class="net-total-item"><NetArrow dir="down" muted />{{ formatBytes(flowSummary.rxBytes, 0) }}</span>
        <span class="net-total-item"><NetArrow dir="up" muted />{{ formatBytes(flowSummary.txBytes, 0) }}</span>
      </span>
    </div>

    <!-- 色块延迟与丢包区（单列左延迟右丢包，兼容任意数量测速点） -->
    <div v-if="hasAnyLatency" class="latency-section">
      <LatencyBlocks
        :server="server"
        :sys-config="sysConfig"
        :card-columns="cardColumns"
        :max-latency-items="maxLatencyItems"
        :show-blocks="showBlocks"
        :threshold-mode="thresholdMode"
      />
    </div>
    <div v-else class="latency-empty">
      <span>{{ t('noLatencyData') }}</span>
    </div>

    <!-- 底部计费与到期信息 -->
    <div v-if="hasFooter" class="card-footer tabular">
      <span v-if="priceText" class="footer-price">{{ priceText }}</span>
      <span v-if="expireInfo" class="footer-expire" :class="`tone-${expireInfo.tone}`">
        {{ expireInfo.label }}
      </span>
    </div>
  </router-link>
</template>

<style scoped>
.server-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6.5px;
  padding: 11px 14px;
  border-radius: 14px;
  color: inherit;
  transition: border-color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease;
  min-width: 0;
}

.server-card.is-wide {
  padding: 15px 17px;
  gap: 9px;
}

.server-card:hover {
  z-index: 12;
  border-color: var(--border-strong);
  box-shadow: var(--shadow-card-hover);
  transform: translateY(-1px);
}

.server-card.is-offline {
  background: var(--bg-card-offline);
  border-style: dashed;
  border-color: var(--border-offline);
  box-shadow: var(--shadow-card);
}

.server-card.is-offline:hover {
  border-color: var(--lat-bad);
  box-shadow: var(--shadow-card-hover);
}

.server-card.is-offline .server-name {
  color: var(--text-secondary);
}

.server-card.is-offline .card-os-group {
  background: rgba(148, 163, 184, 0.1);
  border-color: rgba(148, 163, 184, 0.2);
}

.server-card.is-offline .flag-icon,
.server-card.is-offline .os-icon {
  filter: grayscale(0.8);
  opacity: 0.72;
}

.server-card.is-offline .spec-row,
.server-card.is-offline .metric-stack,
.server-card.is-offline .net-row,
.server-card.is-offline .card-footer {
  opacity: 0.52;
  filter: grayscale(0.65);
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  min-height: 22px;
}

.card-title-group {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1;
}

.flag-icon {
  width: 20px;
  height: 14px;
  border-radius: 2.5px;
  object-fit: cover;
  flex-shrink: 0;
  box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.08);
}

.flag-fallback {
  font-size: 14px;
  line-height: 1;
  flex-shrink: 0;
}

.server-name {
  font-size: 13.5px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--text-primary);
}

.is-wide .server-name {
  font-size: 14.5px;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10.5px;
  font-weight: 500;
  padding: 0 6px;
  line-height: 16px;
  border-radius: 999px;
  flex-shrink: 0;
}

.status-badge.is-offline {
  color: var(--status-offline-text);
  background: var(--status-offline-soft);
  border: 1px solid var(--status-offline-border);
  font-weight: 600;
}

.offline-badge-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--lat-bad);
  flex-shrink: 0;
}

.tag-row {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: nowrap;
  overflow: hidden;
}

.tag-pill {
  font-size: 10.5px;
  padding: 0 6px;
  line-height: 17px;
  border-radius: 999px;
  background: var(--bg-inset);
  color: var(--text-secondary);
  border: 1px solid var(--border-subtle);
  white-space: nowrap;
}

.card-os-group {
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: var(--bg-inset);
  border: 1px solid var(--border-subtle);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.os-icon {
  width: 14px;
  height: 14px;
  object-fit: contain;
  display: block;
  flex-shrink: 0;
}

.os-icon--fallback {
  color: var(--text-muted);
}

.spec-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  color: var(--text-muted);
  min-height: 16px;
  margin-top: -2px;
}

.spec-left {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.spec-right {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.meta-chip {
  font-size: 10px;
  font-weight: 500;
  padding: 0 5px;
  height: 16px;
  line-height: 16px;
  border-radius: 4px;
  background: var(--bg-inset);
  color: var(--text-secondary);
}

.metric-stack {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.metric-line {
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr) 42px;
  align-items: center;
  gap: 7px;
  min-height: 15px;
}

.metric-key {
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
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

.metric-pct {
  font-size: 11px;
  font-weight: 600;
  text-align: right;
  color: var(--text-primary);
  white-space: nowrap;
}

.metric-pct.is-infinity {
  font-size: 13px;
  line-height: 1;
  color: var(--text-muted);
}

.net-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  min-height: 16px;
}

.net-speeds {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.speed-item {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-weight: 500;
  color: var(--text-secondary);
  white-space: nowrap;
  min-width: 54px;
}

.net-total {
  font-size: 10.5px;
  white-space: nowrap;
  text-align: right;
}

.net-total--dual {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}

.net-total-item {
  display: inline-flex;
  align-items: center;
  gap: 1.5px;
}

.latency-section {
  padding-top: 6px;
  border-top: 1px solid var(--border-subtle);
}

.latency-empty {
  padding-top: 6px;
  border-top: 1px solid var(--border-subtle);
  font-size: 11px;
  color: var(--text-muted);
  min-height: 24px;
  display: flex;
  align-items: center;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 6px;
  border-top: 1px dashed var(--border-subtle);
  font-size: 11px;
  color: var(--text-muted);
  min-height: 18px;
  margin-top: auto;
}

.footer-price {
  font-weight: 600;
  color: var(--text-secondary);
}

.footer-expire.tone-warn {
  color: var(--lat-fair-text);
  font-weight: 500;
}

.footer-expire.tone-danger {
  color: var(--lat-bad-text);
  font-weight: 600;
}
</style>
