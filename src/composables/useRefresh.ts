import { readonly, ref, shallowRef } from 'vue'
import type { createConfigState } from './useConfig'
import type { createPreferencesState } from './usePreferences'
import type { createStoriesState, FeedRequest, ReadyFeedItem } from './useStories'
import { localDate } from '@/utils/dates'

export function createRefreshState(
  configuration: ReturnType<typeof createConfigState>,
  preferences: ReturnType<typeof createPreferencesState>,
  stories: ReturnType<typeof createStoriesState>,
  now: () => Date = () => new Date(),
) {
  const refreshing = ref(false)
  const error = shallowRef<unknown>(null)
  let pending: Promise<void> | undefined
  let generation = 0
  let failedDay: string | null = null
  let failureReason: 'manual' | 'day' = 'manual'
  function perform(reason: 'manual' | 'day', retrying = false): Promise<void> {
    if (pending) return pending
    preferences.observeDay()
    const requestedDay = localDate(now())
    if (reason === 'day' && !retrying && failedDay === requestedDay) return Promise.resolve()
    const recovering = configuration.config.value?.maintenance.enabled === true
    if (reason === 'day' && recovering) return Promise.resolve()
    if (recovering ? !preferences.beginMaintenanceRetry() : !preferences.beginRefresh(reason))
      return Promise.resolve()
    const version = ++generation
    const original = configuration.state.value
    const saved = preferences.saved.value
    const selection = saved
      ? {
          schemaVersion: saved.schemaVersion,
          languages: { ...saved.languages },
          fontSize: saved.fontSize,
        }
      : null
    refreshing.value = true
    error.value = null
    pending = (async () => {
      try {
        const candidate = await configuration.prepare()
        const date = localDate(now())
        const request: FeedRequest | null =
          selection && preferences.phase.value === 'ready'
            ? {
                manifest: candidate.manifest,
                preferences: selection,
                date,
                content: candidate.content,
              }
            : null
        const ready: ReadyFeedItem[] =
          request && !candidate.config.maintenance.enabled ? await stories.prepare(request) : []
        if (localDate(now()) !== date) throw new Error('Local date changed during refresh')
        if (
          version !== generation ||
          configuration.state.value !== original ||
          preferences.saved.value !== saved ||
          (!recovering && preferences.screen.value !== 'stories')
        )
          return
        // All fallible network/validation work finished. Vue renders these synchronous writes together.
        configuration.commit(candidate)
        if (preferences.phase.value === 'ready')
          preferences.applyRefresh(candidate.config, candidate.manifest, date)
        if (request) stories.publish(request, ready)
        failedDay = null
      } catch (failure) {
        if (version === generation) {
          error.value = failure
          failureReason = reason
          if (reason === 'day') failedDay = requestedDay
        }
      } finally {
        if (version === generation) {
          pending = undefined
          refreshing.value = false
          preferences.finishRefresh()
        }
      }
    })()
    return pending
  }
  function refresh() {
    return perform('manual')
  }
  function refreshDay() {
    return perform('day')
  }
  function retry() {
    return perform(failureReason, true)
  }
  function clearDayError() {
    if (!refreshing.value && failureReason === 'day') {
      error.value = null
      failedDay = null
    }
  }
  function cancel() {
    ++generation
    pending = undefined
    refreshing.value = false
    error.value = null
    failedDay = null
    preferences.finishRefresh()
  }
  return {
    refreshing: readonly(refreshing),
    error: readonly(error),
    refresh,
    refreshDay,
    retry,
    clearDayError,
    cancel,
  }
}
