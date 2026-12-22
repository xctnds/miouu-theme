<script setup>
import { watchEffect } from 'vue'
import { useAppState } from '@/composables/useAppState.js'
import TopBar from '@/components/TopBar.vue'
import AppFooter from '@/components/AppFooter.vue'
import ThemeSettingsModal from '@/components/ThemeSettingsModal.vue'
import TurnstileModal from '@/components/TurnstileModal.vue'

const { siteTitle } = useAppState()

watchEffect(() => {
  if (typeof document !== 'undefined' && siteTitle.value) {
    document.title = siteTitle.value
  }
})
</script>

<template>
  <div class="app-shell">
    <TopBar />
    <router-view />
    <AppFooter />
    <ThemeSettingsModal />
    <TurnstileModal />
  </div>
</template>
