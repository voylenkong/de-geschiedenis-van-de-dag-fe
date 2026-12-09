import { computed, readonly, shallowRef } from 'vue'
import type { AppConfig, Manifest } from '@/types/contracts'
import { createContentService, type ContentService } from '@/services/content'
import { createHttpClient, type Fetcher } from '@/services/http'

export type ReadyConfig = {
  status: 'ready'
  config: AppConfig
  manifest: Manifest
  content: ContentService
}
type BootstrapState =
  { status: 'idle' | 'loading' } | { status: 'error'; error: unknown } | ReadyConfig

// Factory keeps tests isolated; the application below uses one shared instance.
export function createConfigState(baseUrl: () => unknown, fetcher?: Fetcher) {
  const state = shallowRef<BootstrapState>({ status: 'idle' })
  let pending: Promise<void> | undefined
  async function prepare(): Promise<ReadyConfig> {
    const policy = state.value.status === 'ready' ? state.value.config.network : undefined
    const content = createContentService(baseUrl(), createHttpClient(fetcher), policy)
    const config = await content.loadConfig()
    const manifest = await content.loadManifest()
    return { status: 'ready', config, manifest, content }
  }
  function commit(candidate: ReadyConfig) {
    state.value = candidate
  }
  function load(): Promise<void> {
    if (pending) return pending
    if (state.value.status === 'ready') return Promise.resolve()
    state.value = { status: 'loading' }
    pending = (async () => {
      try {
        commit(await prepare())
      } catch (error) {
        state.value = { status: 'error', error }
      }
    })().finally(() => {
      pending = undefined
    })
    return pending
  }
  return {
    state: readonly(state),
    config: computed(() => (state.value.status === 'ready' ? state.value.config : null)),
    manifest: computed(() => (state.value.status === 'ready' ? state.value.manifest : null)),
    content: computed(() => (state.value.status === 'ready' ? state.value.content : null)),
    load,
    prepare,
    commit,
  }
}

const shared = createConfigState(() => import.meta.env.VITE_CONTENT_BASE_URL)
export function useConfig() {
  return shared
}
