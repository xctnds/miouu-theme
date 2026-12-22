<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAppState } from '@/composables/useAppState.js'
import { getAdminEntryUrl } from '@/utils/config.js'

const route = useRoute()
const {
  state,
  effectiveTheme,
  siteTitle,
  t,
  toggleColorMode,
  setSearchQuery,
  openSettings
} = useAppState()

const isDashboard = computed(() => route.name === 'dashboard')
const adminUrl = computed(() => getAdminEntryUrl())

const mobileSearchOpen = ref(false)
const mobileSearchInput = ref(null)
const hasSearchQuery = computed(() => state.searchQuery.trim().length > 0)

const toggleMobileSearch = () => {
  mobileSearchOpen.value = !mobileSearchOpen.value
  if (mobileSearchOpen.value) {
    nextTick(() => mobileSearchInput.value?.focus())
  }
}

const closeMobileSearch = () => {
  mobileSearchOpen.value = false
}

const clearOrCloseMobileSearch = () => {
  if (hasSearchQuery.value) {
    setSearchQuery('')
    nextTick(() => mobileSearchInput.value?.focus())
  } else {
    mobileSearchOpen.value = false
  }
}

watch(isDashboard, (val) => {
  if (!val) mobileSearchOpen.value = false
})

const wsStatusLabel = computed(() => {
  switch (state.wsState) {
    case 'connected':
      return t('live')
    case 'reconnecting':
      return t('reconnecting')
    case 'paused':
      return t('paused')
    default:
      return t('disconnected')
  }
})
</script>

<template>
  <header class="topbar">
    <div class="topbar-inner">
      <router-link to="/" class="brand">
        <span class="brand-mark" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            width="25"
            height="25"
            fill="none"
            stroke="currentColor"
            stroke-width="1.75"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M8.4 20.5A9.2 9.2 0 1 1 16.4 20.1" />
            <path d="M8.4 20.5c.3-2.9-.2-5-1.5-6.8-.7-1-1.3-1.9-1-2.5.4-.7 1.6-.3 3.1.2 1.2.4 2 .1 2.4-1.3.4-1.4.6-3.7 1.3-3.9.8-.2 1.9 2.2 2.8 4.8 1 2.9 1.4 5.9.9 9.1" />
          </svg>
        </span>
        <span class="brand-title truncate">{{ siteTitle }}</span>
        <span class="ws-pill" :class="`ws-pill--${state.wsState}`">
          <span class="ws-dot"></span>
          <span class="ws-text">{{ wsStatusLabel }}</span>
        </span>
      </router-link>

      <div class="topbar-actions">
        <div v-if="isDashboard" class="search-box">
          <svg class="search-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            class="search-input"
            :value="state.searchQuery"
            :placeholder="t('searchPlaceholder')"
            @input="setSearchQuery($event.target.value)"
          />
        </div>

        <button
          v-if="isDashboard"
          type="button"
          class="icon-btn mobile-search-btn"
          :class="{ 'is-active': mobileSearchOpen || hasSearchQuery }"
          :title="t('search')"
          :aria-label="t('search')"
          :aria-expanded="mobileSearchOpen"
          @click="toggleMobileSearch"
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </button>

        <button
          type="button"
          class="icon-btn"
          :title="t('settings')"
          :aria-label="t('settings')"
          @click="openSettings"
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9">
            <line x1="4" y1="7" x2="20" y2="7" />
            <circle cx="9" cy="7" r="2" fill="var(--bg-card)" />
            <line x1="4" y1="12" x2="20" y2="12" />
            <circle cx="15" cy="12" r="2" fill="var(--bg-card)" />
            <line x1="4" y1="17" x2="20" y2="17" />
            <circle cx="11" cy="17" r="2" fill="var(--bg-card)" />
          </svg>
        </button>

        <button
          type="button"
          class="icon-btn"
          :title="t('switchTheme')"
          :aria-label="t('switchTheme')"
          @click="toggleColorMode"
        >
          <svg v-if="effectiveTheme === 'dark'" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9">
            <circle cx="12" cy="12" r="4.5" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
          </svg>
          <svg v-else viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9">
            <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z" />
          </svg>
        </button>

        <a :href="adminUrl" class="icon-btn" :title="t('admin')" :aria-label="t('admin')">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9">
            <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 .99-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51.99H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </a>
      </div>
    </div>

    <div v-if="isDashboard && mobileSearchOpen" class="mobile-search-bar">
      <div class="mobile-search-inner">
        <svg class="search-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          ref="mobileSearchInput"
          type="search"
          class="search-input mobile-search-input"
          :value="state.searchQuery"
          :placeholder="t('searchPlaceholder')"
          @input="setSearchQuery($event.target.value)"
          @keydown.esc="closeMobileSearch"
        />
        <button
          type="button"
          class="mobile-search-clear"
          :title="hasSearchQuery ? t('clearSearch') : t('close')"
          :aria-label="hasSearchQuery ? t('clearSearch') : t('close')"
          @click="clearOrCloseMobileSearch"
        >
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  </header>
</template>

<style scoped>
.topbar {
  position: sticky;
  top: 0;
  z-index: 40;
  background: var(--bg-topbar);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border-subtle);
}

.topbar-inner {
  max-width: var(--container-max);
  margin: 0 auto;
  padding: 10px 18px;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  align-items: center;
  gap: 11px;
}

.brand {
  grid-column: 1 / 4;
  justify-self: start;
  max-width: 100%;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  background: transparent;
  color: var(--text-primary);
  flex-shrink: 0;
}

.brand-title {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: -0.015em;
  color: var(--text-primary);
}

.ws-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  background: var(--bg-inset);
  color: var(--text-muted);
  border: 1px solid var(--border-subtle);
  flex-shrink: 0;
}

.ws-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--status-offline);
}

.ws-pill--connected {
  color: var(--lat-good);
  background: var(--status-online-soft);
  border-color: transparent;
}

.ws-pill--connected .ws-dot {
  background: var(--status-online);
}

.ws-pill--reconnecting {
  color: var(--lat-warn);
  background: rgba(217, 119, 6, 0.1);
  border-color: transparent;
}

.ws-pill--reconnecting .ws-dot {
  background: var(--bar-warn);
}

.ws-pill--paused .ws-dot {
  background: var(--bar-warn);
}

.topbar-actions {
  grid-column: 4 / 5;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  min-width: 0;
}

.topbar-actions .icon-btn {
  flex-shrink: 0;
}

.search-box {
  position: relative;
  display: flex;
  align-items: center;
  flex: 1 1 auto;
  min-width: 0;
}

.search-icon {
  position: absolute;
  left: 10px;
  color: var(--text-muted);
  pointer-events: none;
}

.search-input {
  width: 100%;
  min-width: 0;
  height: 34px;
  padding: 0 12px 0 30px;
  border-radius: 10px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-card);
  font-size: 12.5px;
  outline: none;
  transition: border-color 0.16s ease, width 0.2s ease;
}

.search-input::placeholder {
  color: var(--text-muted);
}

.search-input:focus {
  border-color: var(--border-strong);
}

.mobile-search-btn,
.mobile-search-bar {
  display: none;
}

@media (max-width: 1040px) {
  .topbar-inner {
    display: flex;
    justify-content: space-between;
    gap: 12px;
  }

  .topbar-actions {
    width: auto;
    flex-shrink: 0;
  }

  .search-box {
    flex: 0 0 auto;
  }

  .search-input {
    width: 170px;
  }
}

@media (max-width: 767px) {
  .topbar-inner {
    padding: 10px 14px;
    gap: 8px;
  }

  .topbar-actions {
    gap: 6px;
  }

  .search-box,
  .ws-text {
    display: none;
  }

  .mobile-search-btn {
    display: inline-flex;
  }

  .mobile-search-btn.is-active {
    border-color: var(--border-strong);
    color: var(--text-primary);
    background: var(--bg-inset);
  }

  .mobile-search-bar {
    display: block;
    padding: 0 14px 10px;
  }

  .mobile-search-inner {
    position: relative;
    display: flex;
    align-items: center;
    width: 100%;
  }

  .mobile-search-input {
    width: 100%;
    height: 36px;
    padding-right: 34px;
  }

  .mobile-search-clear {
    position: absolute;
    right: 6px;
    width: 24px;
    height: 24px;
    padding: 0;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--text-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .mobile-search-clear:hover {
    color: var(--text-primary);
    background: var(--bg-inset);
  }

  .ws-pill {
    padding: 0 6px;
  }
}
</style>
