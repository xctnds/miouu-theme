<script setup>
import { nextTick, ref, watch } from 'vue'
import { useAppState } from '@/composables/useAppState.js'
import { verifyTurnstileWithConfig } from '@/utils/api.js'
import { renderTurnstileWidget } from '@/utils/turnstile.js'

const { turnstileModal, effectiveTheme, t, closeTurnstileModal } = useAppState()
const containerRef = ref(null)
const errorText = ref('')
const busy = ref(false)

const mountWidget = async () => {
  errorText.value = ''
  if (!turnstileModal.open || !turnstileModal.siteKey) return
  await nextTick()
  if (!containerRef.value) return
  busy.value = true
  try {
    await renderTurnstileWidget(containerRef.value, turnstileModal.siteKey, effectiveTheme.value)
    const res = await verifyTurnstileWithConfig(turnstileModal.apiIndex || 0)
    if (res.verified) {
      const cb = turnstileModal.onSuccess
      closeTurnstileModal()
      if (typeof cb === 'function') cb()
    } else {
      errorText.value = res.error || t('turnstileError')
    }
  } catch {
    errorText.value = t('turnstileError')
  } finally {
    busy.value = false
  }
}

watch(
  () => turnstileModal.open,
  (open) => {
    if (open) mountWidget()
  }
)
</script>

<template>
  <Teleport to="body">
    <div v-if="turnstileModal.open" class="modal-backdrop">
      <div class="modal-card card-surface" role="dialog" aria-modal="true" :aria-label="t('turnstileTitle')">
        <h2 class="modal-title">{{ t('turnstileTitle') }}</h2>
        <p class="modal-desc">{{ t('turnstileDesc') }}</p>
        <div ref="containerRef" class="turnstile-box"></div>
        <div v-if="errorText" class="modal-error">{{ errorText }}</div>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" @click="closeTurnstileModal">{{ t('close') }}</button>
          <button v-if="errorText" type="button" class="btn-primary" :disabled="busy" @click="mountWidget">
            {{ t('retry') }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 120;
  background: rgba(15, 23, 42, 0.36);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.modal-card {
  width: 100%;
  max-width: 380px;
  padding: 24px;
  text-align: center;
  box-shadow: var(--shadow-popover);
}

.modal-title {
  margin: 0 0 6px;
  font-size: 16px;
  font-weight: 600;
}

.modal-desc {
  margin: 0 0 18px;
  font-size: 13px;
  color: var(--text-secondary);
}

.turnstile-box {
  min-height: 68px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-error {
  margin-top: 12px;
  font-size: 12.5px;
  color: var(--lat-bad);
}

.modal-actions {
  margin-top: 18px;
  display: flex;
  justify-content: center;
  gap: 8px;
}
</style>
