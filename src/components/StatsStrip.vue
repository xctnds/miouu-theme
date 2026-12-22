<script setup>
import { useAppState } from '@/composables/useAppState.js'
import { formatBytes, formatSpeed } from '@/utils/format.js'
import NetArrow from './NetArrow.vue'

defineProps({
  stats: {
    type: Object,
    required: true
  }
})

const { t } = useAppState()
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

    <div class="stat-item card-surface">
      <span class="stat-label">{{ t('liveDownload') }}</span>
      <div class="stat-value tabular">
        <NetArrow dir="down" />
        <span>{{ formatSpeed(stats.globalSpeedIn) }}</span>
      </div>
    </div>

    <div class="stat-item card-surface">
      <span class="stat-label">{{ t('liveUpload') }}</span>
      <div class="stat-value tabular">
        <NetArrow dir="up" />
        <span>{{ formatSpeed(stats.globalSpeedOut) }}</span>
      </div>
    </div>

    <div class="stat-item card-surface">
      <span class="stat-label">{{ t('totalTraffic') }}</span>
      <div class="stat-value stat-value--dual tabular">
        <span class="dual-entry"><NetArrow dir="down" />{{ formatBytes(stats.globalNetRx) }}</span>
        <span class="dual-entry"><NetArrow dir="up" />{{ formatBytes(stats.globalNetTx) }}</span>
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
  gap: 12px;
  flex-wrap: nowrap;
  align-items: center;
}

.dual-entry {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-weight: 600;
  color: var(--text-primary);
}

@media (max-width: 1200px) {
  .stat-value,
  .stat-total {
    font-size: 16px;
  }
}

@media (max-width: 960px) {
  .stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 520px) {
  .stat-item {
    padding: 12px 14px;
  }

  .stat-value,
  .stat-total {
    font-size: 15px;
  }
}
</style>
