<script setup>
import { computed, ref, watch } from 'vue'
import { useAppState } from '@/composables/useAppState.js'
import { isAdminLoggedIn } from '@/utils/http.js'

const { state, t, closeSettings, persistThemeOptions, setLanguage } = useAppState()

const isAdmin = computed(() => Boolean(state.config.authorization || isAdminLoggedIn()))

const formCardCols = ref(4)
const formMaxLatency = ref(4)
const formShowBlocks = ref(true)
const formThresholdMode = ref('regional')
const saving = ref(false)
const feedback = ref({ type: '', text: '' })

watch(
  () => state.settingsOpen,
  (open) => {
    if (open) {
      const opts = state.config.theme_options || {}
      formCardCols.value = [2, 3, 4].includes(Number(opts.card_columns)) ? Number(opts.card_columns) : 4
      const maxVal = Number(opts.max_latency_items)
      formMaxLatency.value = Number.isInteger(maxVal) && maxVal >= 1 && maxVal <= 4 ? maxVal : 4
      formShowBlocks.value = opts.show_latency_blocks !== false
      formThresholdMode.value = opts.latency_threshold_mode === 'global' ? 'global' : 'regional'
      feedback.value = { type: '', text: '' }
    }
  }
)

const onSave = async () => {
  if (saving.value) return
  saving.value = true
  feedback.value = { type: '', text: '' }
  try {
    await persistThemeOptions({
      card_columns: formCardCols.value,
      max_latency_items: formMaxLatency.value,
      show_latency_blocks: formShowBlocks.value,
      latency_threshold_mode: formThresholdMode.value
    })
    feedback.value = { type: 'ok', text: t('saveSuccess') }
    setTimeout(() => closeSettings(), 500)
  } catch (err) {
    feedback.value = { type: 'error', text: `${t('saveFailed')}: ${err?.message || 'Error'}` }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="state.settingsOpen" class="modal-backdrop" @click.self="closeSettings">
      <div class="modal-card card-surface" role="dialog" aria-modal="true" :aria-label="t('settings')">
        <div class="modal-head">
          <h2 class="modal-title">{{ t('settings') }}</h2>
          <button type="button" class="icon-btn" :aria-label="t('close')" @click="closeSettings">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div class="modal-body">
          <div class="setting-section-title">{{ t('localPrefs') }}</div>

          <div class="setting-row">
            <div class="setting-info">
              <div class="setting-name">{{ t('language') }}</div>
              <div class="setting-desc">{{ t('languageDesc') }}</div>
            </div>
            <div class="seg-group">
              <button
                type="button"
                class="seg-btn"
                :class="{ 'is-active': state.lang === 'zh' }"
                @click="setLanguage('zh')"
              >
                {{ t('langZh') }}
              </button>
              <button
                type="button"
                class="seg-btn"
                :class="{ 'is-active': state.lang === 'en' }"
                @click="setLanguage('en')"
              >
                {{ t('langEn') }}
              </button>
            </div>
          </div>

          <template v-if="isAdmin">
            <div class="setting-divider"></div>
            <div class="setting-section-title">{{ t('siteThemeSettings') }}</div>

            <div class="setting-row">
              <div class="setting-info">
                <div class="setting-name">{{ t('maxLatencyItems') }}</div>
                <div class="setting-desc">{{ t('maxLatencyItemsDesc') }}</div>
              </div>
              <div class="seg-group">
                <button
                  v-for="n in [1, 2, 3, 4]"
                  :key="n"
                  type="button"
                  class="seg-btn seg-btn--sm"
                  :class="{ 'is-active': formMaxLatency === n }"
                  @click="formMaxLatency = n"
                >
                  {{ t(`items${n}`) }}
                </button>
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-info">
                <div class="setting-name">{{ t('showLatencyBlocks') }}</div>
                <div class="setting-desc">{{ t('showLatencyBlocksDesc') }}</div>
              </div>
              <div class="seg-group">
                <button
                  type="button"
                  class="seg-btn"
                  :class="{ 'is-active': formShowBlocks }"
                  @click="formShowBlocks = true"
                >
                  {{ t('enabled') }}
                </button>
                <button
                  type="button"
                  class="seg-btn"
                  :class="{ 'is-active': !formShowBlocks }"
                  @click="formShowBlocks = false"
                >
                  {{ t('disabled') }}
                </button>
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-info">
                <div class="setting-name">{{ t('latencyThresholdMode') }}</div>
                <div class="setting-desc">{{ t('latencyThresholdModeDesc') }}</div>
              </div>
              <div class="seg-group">
                <button
                  type="button"
                  class="seg-btn"
                  :class="{ 'is-active': formThresholdMode === 'regional' }"
                  @click="formThresholdMode = 'regional'"
                >
                  {{ t('thresholdRegional') }}
                </button>
                <button
                  type="button"
                  class="seg-btn"
                  :class="{ 'is-active': formThresholdMode === 'global' }"
                  @click="formThresholdMode = 'global'"
                >
                  {{ t('thresholdGlobal') }}
                </button>
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-info">
                <div class="setting-name">{{ t('cardColumns') }}</div>
                <div class="setting-desc">{{ t('cardColumnsDesc') }}</div>
              </div>
              <div class="seg-group">
                <button
                  v-for="c in [2, 3, 4]"
                  :key="c"
                  type="button"
                  class="seg-btn seg-btn--sm"
                  :class="{ 'is-active': formCardCols === c }"
                  @click="formCardCols = c"
                >
                  {{ t(`col${c}`) }}
                </button>
              </div>
            </div>

            <div v-if="feedback.text" class="feedback" :class="`is-${feedback.type}`">
              {{ feedback.text }}
            </div>
          </template>
        </div>

        <div class="modal-foot">
          <template v-if="isAdmin">
            <button type="button" class="btn-secondary" @click="closeSettings">{{ t('cancel') }}</button>
            <button type="button" class="btn-primary" :disabled="saving" @click="onSave">
              {{ saving ? t('saving') : t('save') }}
            </button>
          </template>
          <button v-else type="button" class="btn-secondary" @click="closeSettings">{{ t('close') }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: rgba(15, 23, 42, 0.32);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.modal-card {
  width: 100%;
  max-width: 440px;
  max-height: calc(100vh - 40px);
  display: flex;
  flex-direction: column;
  box-shadow: var(--shadow-popover);
  overflow: hidden;
}

.modal-head {
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
}

.modal-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.modal-body {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  overflow-y: auto;
}

.setting-section-title {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-muted);
  letter-spacing: 0.02em;
  margin-bottom: -4px;
}

.setting-divider {
  height: 1px;
  background: var(--border-subtle);
  margin: 2px 0;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.setting-info {
  min-width: 0;
}

.setting-name {
  font-size: 13.5px;
  font-weight: 500;
  color: var(--text-primary);
}

.setting-desc {
  font-size: 11.5px;
  color: var(--text-muted);
  margin-top: 2px;
}

.seg-group {
  display: inline-flex;
  padding: 3px;
  border-radius: 10px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-inset);
  flex-shrink: 0;
}

.seg-btn {
  height: 28px;
  padding: 0 11px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}

.seg-btn--sm {
  padding: 0 9px;
}

.seg-btn.is-active {
  background: var(--bg-card);
  color: var(--text-primary);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
}

.feedback {
  font-size: 12.5px;
  padding: 8px 12px;
  border-radius: 8px;
}

.feedback.is-ok {
  color: var(--lat-good);
  background: var(--status-online-soft);
}

.feedback.is-error {
  color: var(--lat-bad);
  background: rgba(220, 38, 38, 0.08);
}

.modal-foot {
  padding: 14px 20px;
  border-top: 1px solid var(--border-subtle);
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
