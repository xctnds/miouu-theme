<script setup>
import { computed, ref } from 'vue'
import { useAppState } from '@/composables/useAppState.js'
import { formatShortTime } from '@/utils/format.js'
import { extractLatencyBlockRows } from '@/utils/latency.js'

const props = defineProps({
  server: {
    type: Object,
    required: true
  },
  sysConfig: {
    type: Object,
    default: () => ({})
  },
  cardColumns: {
    type: Number,
    default: 4
  },
  maxLatencyItems: {
    type: Number,
    default: 4
  },
  showBlocks: {
    type: Boolean,
    default: true
  },
  thresholdMode: {
    type: String,
    default: 'regional'
  }
})

const { state, t } = useAppState()
const hovered = ref(null) // { rowKey, index, kind: 'ping' | 'loss' }

const rows = computed(() =>
  extractLatencyBlockRows(props.server, state.config, state.lang, {
    maxCount: props.maxLatencyItems,
    thresholdMode: props.thresholdMode,
    showHistory: props.showBlocks && props.sysConfig?.show_three_net_details === true
  })
)

const isDense = computed(() => Number(props.cardColumns) === 4)
const isWideCard = computed(() => Number(props.cardColumns) === 2)

const formatPingValue = (row) => {
  if (row.pingState === 'timeout') return t('timeout')
  if (row.pingState === 'ok') return `${Math.round(row.pingValue)}ms`
  return '--'
}

const formatLossPercent = (value) => `${value.toFixed(value % 1 === 0 ? 0 : 1)}%`

const formatLossValue = (row) => {
  if (row.lossState === 'ok') return formatLossPercent(row.lossValue)
  return '--'
}

const getTooltipInfo = (row, kind = 'ping', forceAlignRight = false) => {
  if (!hovered.value || hovered.value.rowKey !== row.key || hovered.value.kind !== kind) return null
  const idx = hovered.value.index
  const block = row.blocks[idx]
  if (!block) return null

  const time = block.ts > 0 ? formatShortTime(block.ts) : ''

  if (kind === 'loss') {
    const valText =
      block.lossState === 'ok'
        ? `${t('loss')} ${formatLossPercent(block.lossValue)}`
        : block.lossState === 'timeout'
          ? t('timeout')
          : t('noSample')
    return {
      time,
      valText,
      level: block.lossLevel || 'empty',
      alignRight: true
    }
  }

  let valText = t('noSample')
  if (block.state === 'timeout') valText = t('timeout')
  else if (block.state === 'ok') valText = `${Math.round(block.value)}ms`

  return {
    time,
    valText,
    level: block.level,
    alignRight: forceAlignRight || idx > row.blocks.length * 0.55
  }
}

const onEnter = (rowKey, index, kind = 'ping') => {
  hovered.value = { rowKey, index, kind }
}

const onLeave = () => {
  hovered.value = null
}
</script>

<template>
  <div
    v-if="rows.length > 0"
    class="lat-blocks"
    :class="{ 'is-dense': isDense, 'is-wide': isWideCard }"
  >
    <div class="lat-list">
      <div
        v-for="row in rows"
        :key="row.key"
        class="lat-pair"
        @click.stop
      >
        <!-- 左格：延迟 -->
        <div class="lat-cell lat-cell--ping" @mouseleave="onLeave">
          <div class="lat-card-head">
            <span class="lat-name-group">
              <span v-if="!row.hasBlocks" class="blk-single" :class="`lv-${row.level}`" aria-hidden="true"></span>
              <span class="lat-label truncate" :title="row.label">{{ row.label }}</span>
            </span>
            <span class="lat-val-wrap tabular">
              <span class="lat-val" :class="`txt-${row.level}`">{{ formatPingValue(row) }}</span>
            </span>
          </div>

          <div v-if="row.hasBlocks" class="lat-strip-wrap">
            <div class="blk-strip" role="img" :aria-label="`${row.label} ${formatPingValue(row)}`">
              <span
                v-for="(blk, idx) in row.blocks"
                :key="idx"
                class="blk"
                :class="`lv-${blk.level}`"
                @mouseenter="onEnter(row.key, idx, 'ping')"
              ></span>
            </div>

            <div
              v-if="getTooltipInfo(row, 'ping')"
              class="blk-tooltip"
              :class="{ 'is-right': getTooltipInfo(row, 'ping').alignRight }"
            >
              <span v-if="getTooltipInfo(row, 'ping').time" class="tt-time tabular">{{ getTooltipInfo(row, 'ping').time }}</span>
              <span class="tt-val tabular" :class="`txt-${getTooltipInfo(row, 'ping').level}`">
                {{ getTooltipInfo(row, 'ping').valText }}
              </span>
            </div>
          </div>
        </div>

        <!-- 右格：丢包 -->
        <div class="lat-cell lat-cell--loss" @mouseleave="onLeave">
          <div class="lat-card-head">
            <span class="lat-name-group">
              <span v-if="!row.hasBlocks" class="blk-single" :class="`lv-${row.lossLevel}`" aria-hidden="true"></span>
              <span class="lat-label lat-label--loss truncate">{{ t('loss') }}</span>
            </span>
            <span class="lat-val-wrap tabular">
              <span class="lat-val" :class="`txt-${row.lossLevel}`">{{ formatLossValue(row) }}</span>
            </span>
          </div>

          <div v-if="row.hasBlocks" class="lat-strip-wrap">
            <div class="blk-strip" role="img" :aria-label="`${row.label} ${t('loss')} ${formatLossValue(row)}`">
              <span
                v-for="(blk, idx) in row.blocks"
                :key="idx"
                class="blk"
                :class="`lv-${blk.lossLevel}`"
                @mouseenter="onEnter(row.key, idx, 'loss')"
              ></span>
            </div>

            <div
              v-if="getTooltipInfo(row, 'loss', true)"
              class="blk-tooltip is-right"
            >
              <span v-if="getTooltipInfo(row, 'loss', true).time" class="tt-time tabular">{{ getTooltipInfo(row, 'loss', true).time }}</span>
              <span class="tt-val tabular" :class="`txt-${getTooltipInfo(row, 'loss', true).level}`">
                {{ getTooltipInfo(row, 'loss', true).valText }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.lat-blocks {
  --blk-size: 6px;
  width: 100%;
  min-width: 0;
}

.lat-blocks.is-dense {
  --blk-size: 5px;
}

.lat-blocks.is-wide {
  --blk-size: 7px;
}

.lat-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.lat-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  min-width: 0;
}

.lat-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 2px 0;
  background: transparent;
  position: relative;
  min-width: 0;
}

.lat-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  width: 100%;
  min-width: 0;
  line-height: 1.2;
}

.lat-name-group {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.lat-label {
  font-size: 11px;
  font-weight: 500;
  color: var(--text-secondary);
}

.lat-label--loss {
  font-size: 10.5px;
  color: var(--text-muted);
}

.lat-strip-wrap {
  position: relative;
  display: block;
  width: 100%;
}

.blk-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  gap: 0;
  flex-wrap: nowrap;
  container-type: inline-size;
}

.blk {
  width: var(--blk-size);
  height: var(--blk-size);
  flex: 0 0 var(--blk-size);
  border-radius: 1.5px;
  transition: transform 0.12s ease, filter 0.12s ease;
}

@supports (width: 1cqi) {
  .blk {
    --blk-fluid: clamp(4.2px, 3.35cqi, 7px);
    width: var(--blk-fluid);
    height: var(--blk-fluid);
    flex: 0 0 var(--blk-fluid);
  }
}

.blk:hover {
  transform: scale(1.28);
  filter: brightness(0.95);
}

.blk-single {
  display: inline-block;
  width: 7px;
  height: 7px;
  flex: 0 0 7px;
  border-radius: 1.5px;
}

/* 4档语义色块 + 空槽 + 超时斜纹 */
.lv-good { background: var(--lat-good); }
.lv-fair { background: var(--lat-fair); }
.lv-high { background: var(--lat-high); }
.lv-bad { background: var(--lat-bad); }
.lv-empty { background: var(--lat-empty); }
.lv-disabled { background: var(--lat-empty); }

.lv-timeout {
  background: repeating-linear-gradient(
    -45deg,
    var(--lat-timeout),
    var(--lat-timeout) 2px,
    rgba(255, 255, 255, 0.35) 2px,
    rgba(255, 255, 255, 0.35) 4px
  );
}

.lat-val-wrap {
  display: inline-flex;
  align-items: baseline;
  justify-content: flex-end;
  gap: 4px;
  white-space: nowrap;
  flex-shrink: 0;
}

.lat-val {
  font-size: 11px;
  font-weight: 600;
  line-height: 1.2;
}

.txt-good { color: var(--lat-good-text); }
.txt-fair { color: var(--lat-fair-text); }
.txt-high { color: var(--lat-high-text); }
.txt-bad { color: var(--lat-bad-text); }
.txt-timeout { color: var(--lat-timeout); font-size: 10.5px; }
.txt-empty,
.txt-disabled { color: var(--text-muted); }

.blk-tooltip {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 0;
  z-index: 35;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  border-radius: 8px;
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  box-shadow: var(--shadow-popover);
  pointer-events: none;
  white-space: nowrap;
  font-size: 11px;
}

.blk-tooltip.is-right {
  left: auto;
  right: 0;
}

.tt-time {
  color: var(--text-muted);
}

.tt-val {
  font-weight: 600;
}

@media (max-width: 1320px) and (min-width: 1121px) {
  .lat-blocks.is-dense {
    --blk-size: 4px;
  }

  .lat-blocks.is-dense .lat-pair {
    gap: 8px;
  }
}

@media (max-width: 580px) {
  .lat-blocks,
  .lat-blocks.is-dense {
    --blk-size: 5.5px;
  }

  .lat-blocks.is-dense .lat-pair {
    gap: 10px;
  }
}
</style>
