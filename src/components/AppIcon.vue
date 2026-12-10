<script setup lang="ts">
type Icon = 'book' | 'settings' | 'clock' | 'arrow-right' | 'chevron-left' | 'calendar' | 'refresh'
defineProps<{ name: Icon }>()
const paths: Record<Icon, string> = {
  book: 'M12 5.5C9 3.5 5 3.5 2 4.5v15c3-1 7-1 10 1 3-2 7-2 10-1v-15c-3-1-7-1-10 1Zm0 0v15',
  settings:
    'm9.5 3-.7 2-1.6.9-2.1-.4-2 3.5 1.4 1.6v1.8L3.1 14l2 3.5 2.1-.4 1.6.9.7 2h4l.7-2 1.6-.9 2.1.4 2-3.5-1.4-1.6v-1.8l1.4-1.6-2-3.5-2.1.4-1.6-.9-.7-2Z',
  clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  'arrow-right': 'M5 12h14m-5-5 5 5-5 5',
  'chevron-left': 'm15 5-7 7 7 7',
  calendar:
    'M6 4h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8 2v5m8-5v5M4 10h16',
  refresh: 'M20 5v6h-6m6 0a8 8 0 1 0-1 7',
}
</script>
<template>
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="paths[name]" />
    <circle v-if="name === 'settings'" cx="11.5" cy="11.5" r="3" />
  </svg>
</template>
<style scoped>
svg {
  width: 1.25em;
  height: 1.25em;
  flex: none;
}
</style>
