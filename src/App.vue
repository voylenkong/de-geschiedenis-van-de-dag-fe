<script setup lang="ts">
import { onMounted, onUnmounted, shallowRef, watch } from 'vue'
import { initializeTelegram } from '@/services/telegram'
import { useConfig } from '@/composables/useConfig'
import PreferencesShell from '@/components/PreferencesShell.vue'
import MaintenanceView from '@/components/MaintenanceView.vue'
import { useTheme } from '@/composables/useTheme'
import { usePreferences } from '@/composables/usePreferences'
import { useStories } from '@/composables/useStories'
import { createRefreshState } from '@/composables/useRefresh'
import { useDayRollover } from '@/composables/useDayRollover'

const configuration = useConfig()
const { state, config, manifest, content, load } = configuration
const launchError = shallowRef<unknown>(null)
async function start() {
  launchError.value = null
  try {
    initializeTelegram()
  } catch (error) {
    launchError.value = error instanceof Error ? error : new Error('Telegram initialization failed')
    return
  }
  await load()
}
const preferences = usePreferences()
const updates = createRefreshState(configuration, preferences, useStories())
useDayRollover(preferences, updates)
const { refreshing, error: refreshError, refresh, cancel } = updates
function requestRefresh() {
  return refreshError.value === null ? refresh() : updates.retry()
}
onUnmounted(cancel)
onMounted(start)
useTheme(() => config.value?.appearance.theme)
watch(
  () => config.value?.app.name,
  (name) => {
    if (name) document.title = name
  },
)
</script>

<template>
  <main
    class="startup"
    :aria-busy="!launchError && (state.status === 'idle' || state.status === 'loading')"
  >
    <div v-if="launchError" class="startup-error">
      <h1 class="page-title">Unable to start in Telegram</h1>
      <div class="state-panel">
        <p role="alert">Update Telegram or reopen the Mini App, then try again.</p>
        <button type="button" @click="start">Retry</button>
      </div>
    </div>
    <div v-else-if="state.status === 'error'" class="startup-error">
      <h1 class="page-title">Unable to load the app</h1>
      <div class="state-panel">
        <span class="state-symbol" aria-hidden="true">!</span>
        <p role="alert">Check your connection and try again.</p>
        <button type="button" @click="start">Retry</button>
      </div>
    </div>
    <MaintenanceView
      v-else-if="state.status === 'ready' && config?.maintenance.enabled"
      :name="config.app.name"
      :message="config.maintenance.message"
      :busy="refreshing"
      :failed="refreshError !== null"
      @retry="requestRefresh"
    />
    <template v-else-if="state.status === 'ready'">
      <h1 class="sr-only">{{ config?.app.name }}</h1>
      <PreferencesShell
        v-if="config && manifest && content"
        :config="config"
        :manifest="manifest"
        :content="content"
        :refreshing="refreshing"
        :refresh-error="refreshError !== null"
        @refresh="requestRefresh"
      />
    </template>
    <div v-else class="state-panel" role="status">
      <span class="loading-spinner" aria-hidden="true"></span>
      <p>Loading…</p>
    </div>
  </main>
</template>

<style scoped>
button {
  margin-top: 1rem;
  min-height: 44px;
  padding: 0.5rem 1.25rem;
  color: var(--color-on-accent);
  background: var(--color-accent);
  border: 1px solid transparent;
  border-radius: 10px;
  font: inherit;
  cursor: pointer;
}
button:focus-visible {
  outline: 3px solid currentColor;
  outline-offset: 3px;
}
</style>

<style scoped>
.startup-error .state-panel {
  margin-top: 20vh;
}
.startup-error button {
  width: 100%;
  min-height: 48px;
  border-radius: 12px;
}
.loading-spinner {
  display: block;
  width: 32px;
  height: 32px;
  border: 3px solid var(--color-border);
  border-top-color: var(--color-accent);
  border-radius: 50%;
  margin: 0 auto 20px;
  animation: spin 1s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .loading-spinner {
    animation: none;
  }
}
</style>
