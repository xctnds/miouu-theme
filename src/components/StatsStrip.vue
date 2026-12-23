<script setup>
import { computed } from 'vue'
import { useAppState } from '@/composables/useAppState.js'
import { formatBytes, formatSpeed } from '@/utils/format.js'
import { formatCnyAmount, formatUsdAmount } from '@/utils/valuation.js'
import NetArrow from './NetArrow.vue'

const props = defineProps({
  stats: {
    type: Object,
    required: true
  },
  valuation: {
    type: Object,
    default: () => ({
      totalCny: 0,
      totalUsd: 0,
      countedNodes: 0,
      rateDate: '',
      rateSource: 'fallback',
      hidden: false
    })
  }
})

const { t } = useAppState()

const splitValueUnit = (formatted) => {
  const idx = formatted.indexOf(' ')
  if (idx === -1) return { num: formatted, unit: '' }
  return { num: formatted.slice(0, idx), unit: formatted.slice(idx + 1) }
}

const speedIn = computed(() => splitValueUnit(formatSpeed(props.stats.globalSpeedIn)))
const speedOut = computed(() => splitValueUnit(formatSpeed(props.stats.globalSpeedOut)))
const netRx = computed(() => splitValueUnit(formatBytes(props.stats.globalNetRx)))
const netTx = computed(() => splitValueUnit(formatBytes(props.stats.globalNetTx)))

const valuationTooltip = computed(() => {
  if (props.valuation?.hidden) return ''
  const parts = [`${t('valuationNodes')}: ${props.valuation?.countedNodes ?? 0}`]
  if (props.valuation?.rateSource === 'fallback' || !props.valuation?.rateDate) {
    parts.push(t('valuationFallback'))
  } else {
    parts.push(`${t('valuationRateDate')}: ${props.valuation.rateDate}`)
  }
  return parts.join(' · ')
})
</script>

<template>
  <section class="stats-grid" aria-label="Overview statistics">
    <div class="stat-item card-surface">
      <span class="stat-label">{{ t('totalNodes') }}</span>
      <div class="stat-value tabular">
        <span class="stat-online">{{ stats.online ?? 0 }}</span>
        <span class="stat-sep">/</span>
        <span class="stat-total">{{ stats.total ?? 0 }}</span>
      </div>
    </div>

    <div class="stat-item card-surface" :title="valuationTooltip">
      <span class="stat-label">{{ t('remainingValue') }}</span>
      <div class="stat-value stat-value--valuation tabular">
        <span>{{ valuation?.hidden ? '--' : formatCnyAmount(valuation?.totalCny) }}</span>
        <span v-if="!valuation?.hidden" class="stat-sub-usd">{{ formatUsdAmount(valuation?.totalUsd) }}</span>
      </div>
    </div>

    <div class="stat-item card-surface">
      <span class="stat-label">{{ t('liveSpeed') }}</span>
      <div class="stat-value stat-value--dual tabular">
        <span class="dual-entry">
          <NetArrow dir="down" />
          <span class="dual-num">{{ speedIn.num }}</span><span v-if="speedIn.unit" class="dual-unit">{{ speedIn.unit }}</span>
        </span>
        <span class="dual-entry">
          <NetArrow dir="up" />
          <span class="dual-num">{{ speedOut.num }}</span><span v-if="speedOut.unit" class="dual-unit">{{ speedOut.unit }}</span>
        </span>
      </div>
    </div>

    <div class="stat-item card-surface">
      <span class="stat-label">{{ t('totalTraffic') }}</span>
      <div class="stat-value stat-value--dual tabular">
        <span class="dual-entry">
          <NetArrow dir="down" />
          <span class="dual-num">{{ netRx.num }}</span><span v-if="netRx.unit" class="dual-unit">{{ netRx.unit }}</span>
        </span>
        <span class="dual-entry">
          <NetArrow dir="up" />
          <span class="dual-num">{{ netTx.num }}</span><span v-if="netTx.unit" class="dual-unit">{{ netTx.unit }}</span>
        </span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 11px;
  margin-bottom: 10px;
}

.stat-item {
  padding: 11px 15px;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.stat-label {
  font-size: 11.5px;
  color: var(--text-muted);
  font-weight: 500;
}

.stat-value {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--text-primary);
  min-height: 25px;
  white-space: nowrap;
}

.stat-online {
  color: var(--lat-good);
}

.stat-sep {
  font-size: 14px;
  font-weight: 400;
  color: var(--text-muted);
}

.stat-total {
  font-size: 17px;
  font-weight: 500;
  color: var(--text-secondary);
}

.stat-value--dual {
  gap: 10px;
  flex-wrap: nowrap;
  align-items: center;
  min-width: 0;
}

.stat-value--valuation {
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
}

.stat-sub-usd {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-muted);
  letter-spacing: -0.01em;
  white-space: nowrap;
  flex-shrink: 0;
}

.dual-entry {
  display: inline-flex;
  align-items: baseline;
  font-weight: 600;
  color: var(--text-primary);
  min-width: 0;
}

.dual-entry :deep(.net-arrow) {
  align-self: center;
  margin-right: 3px;
}

.dual-unit {
  font-size: 0.78em;
  font-weight: 500;
  letter-spacing: -0.01em;
  color: var(--text-secondary);
  margin-left: 2px;
}

@media (max-width: 1280px) {
  .stat-value,
  .stat-total {
    font-size: 15px;
  }

  .stat-sub-usd {
    font-size: 11.5px;
  }

  .stat-value--dual {
    gap: 8px;
  }
}

@media (max-width: 1120px) {
  .stat-value,
  .stat-total {
    font-size: 13.5px;
  }

  .stat-sub-usd {
    font-size: 11px;
  }

  .stat-value--valuation {
    gap: 4px;
  }

  .stat-value--dual {
    gap: 6px;
  }
}

@media (max-width: 960px) {
  .stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .stat-value,
  .stat-total {
    font-size: 16px;
  }

  .stat-sub-usd {
    font-size: 12px;
  }

  .stat-value--valuation {
    gap: 6px;
  }

  .stat-value--dual {
    gap: 10px;
  }
}

@media (max-width: 520px) {
  .stat-item {
    padding: 12px 14px;
  }

  .stat-value,
  .stat-total {
    font-size: clamp(12px, 3.4vw, 13.5px);
  }

  .stat-sub-usd {
    font-size: clamp(10px, 2.7vw, 11px);
  }

  .stat-value--valuation {
    gap: 4px;
  }

  .stat-sep {
    font-size: 12px;
  }

  .stat-value--dual {
    gap: 5px;
    min-width: 0;
    overflow: hidden;
  }

  .stat-value--dual .dual-num {
    font-size: clamp(11px, 3.1vw, 13px);
  }

  .stat-value--dual .dual-unit {
    font-size: clamp(8.5px, 2.35vw, 10px);
    margin-left: 1px;
  }

  .dual-entry {
    min-width: 0;
  }

  .dual-entry :deep(.net-arrow) {
    margin-right: 1.5px;
  }
}
</style>
