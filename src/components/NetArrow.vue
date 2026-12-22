<script setup>
defineProps({
  dir: {
    type: String,
    default: 'down',
    validator: (v) => v === 'down' || v === 'up'
  },
  muted: {
    type: Boolean,
    default: false
  }
})
</script>

<template>
  <svg
    class="net-arrow"
    :class="[dir === 'up' ? 'is-up' : 'is-down', { 'is-muted': muted }]"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <template v-if="dir === 'up'">
      <path d="M8 13.4V2.6" />
      <path d="M4.2 6.4 8 2.6l3.8 3.8" />
    </template>
    <template v-else>
      <path d="M8 2.6v10.8" />
      <path d="M4.2 9.6 8 13.4l3.8-3.8" />
    </template>
  </svg>
</template>

<style scoped>
.net-arrow {
  display: inline-block;
  width: 0.88em;
  height: 0.88em;
  flex-shrink: 0;
  vertical-align: middle;
}

.net-arrow.is-down {
  color: var(--bar-cpu);
}

.net-arrow.is-up {
  color: var(--bar-ram);
}

.net-arrow.is-muted {
  color: currentColor;
  opacity: 0.85;
}
</style>
