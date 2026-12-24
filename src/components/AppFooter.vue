<script setup>
import { computed } from 'vue'
import { useAppState } from '@/composables/useAppState.js'
import { REPO_URL, THEME_NAME, THEME_REPO_URL } from '@/utils/constants.js'

const { state, hasUpgrade, t } = useAppState()

const versionTitle = computed(() => {
  return state.config.version ? `v${state.config.version}` : 'CF Server Monitor'
})
</script>

<template>
  <footer class="app-footer">
    <div class="footer-inner">
      <a
        :href="REPO_URL"
        target="_blank"
        rel="noopener noreferrer"
        :title="versionTitle"
        class="powered-link"
      >
        Powered by CF Server Monitor
      </a>
      <div class="footer-right">
        <span v-if="hasUpgrade" class="upgrade-hint">
          {{ t('upgradeHint') }}: v{{ state.config.last_workers_version }}
        </span>
        <span class="theme-credit">
          Theme
          <a
            :href="THEME_REPO_URL"
            target="_blank"
            rel="noopener noreferrer"
            :title="THEME_NAME"
            class="powered-link theme-link"
          >
            {{ THEME_NAME }}
          </a>
        </span>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.app-footer {
  border-top: 1px solid var(--border-subtle);
  background: transparent;
}

.footer-inner {
  max-width: var(--container-max);
  margin: 0 auto;
  padding: 9px 18px 11px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--text-muted);
}

.footer-right {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.powered-link,
.theme-credit {
  white-space: nowrap;
}

.powered-link {
  color: var(--text-muted);
  transition: color 0.15s ease;
}

.theme-link {
  font-weight: 500;
  color: var(--text-secondary);
}

.powered-link:hover {
  color: var(--text-primary);
}

.upgrade-hint {
  font-size: 11.5px;
  color: var(--lat-warn);
}

@media (max-width: 767px) {
  .footer-inner {
    padding: 12px 14px 16px;
    gap: 6px 10px;
    font-size: 11.5px;
    flex-wrap: wrap;
  }

  .footer-right {
    gap: 8px;
    flex-wrap: wrap;
    justify-content: flex-end;
  }
}
</style>
