<script setup>
import { useAppState } from '@/composables/useAppState.js'

defineProps({
  visible: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['resume', 'dismiss'])
const { t } = useAppState()
</script>

<template>
  <div v-if="visible" class="timeout-banner notice-box notice-box--warn" role="status">
    <div class="banner-content">
      <div class="banner-title">{{ t('wsTimeoutTitle') }}</div>
      <div class="banner-desc">{{ t('wsTimeoutDesc') }}</div>
    </div>
    <div class="banner-actions">
      <button type="button" class="btn-secondary" @click="emit('dismiss')">{{ t('wsKeepStatic') }}</button>
      <button type="button" class="btn-primary" @click="emit('resume')">{{ t('wsContinue') }}</button>
    </div>
  </div>
</template>

<style scoped>
.timeout-banner {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.banner-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.banner-desc {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 2px;
}

.banner-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

@media (max-width: 640px) {
  .timeout-banner {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
