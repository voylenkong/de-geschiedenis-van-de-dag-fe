import { onMounted, onUnmounted, watch } from 'vue'
import type { createPreferencesState } from './usePreferences'
import type { createRefreshState } from './useRefresh'

// A single local-midnight timer, not a content polling interval. Local constructors handle DST.
export function untilLocalMidnight(date = new Date()): number {
  const midnight = new Date(date.getTime())
  midnight.setHours(24, 0, 0, 0)
  return Math.max(1, midnight.getTime() - date.getTime() + 1)
}
export function useDayRollover(
  preferences: ReturnType<typeof createPreferencesState>,
  refresh: ReturnType<typeof createRefreshState>,
  now: () => Date = () => new Date(),
) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let mounted = false
  function check() {
    clearTimeout(timer)
    if (!mounted || document.visibilityState === 'hidden') return
    preferences.observeDay()
    if (!preferences.viewingToday.value) refresh.clearDayError()
    else if (
      preferences.screen.value === 'stories' &&
      preferences.needsDayUpdate.value &&
      !preferences.busy.value
    )
      void refresh.refreshDay()
    timer = setTimeout(check, untilLocalMidnight(now()))
  }
  function visibility() {
    check()
  }
  const stop = watch(
    () => [
      preferences.phase.value,
      preferences.screen.value,
      preferences.busy.value,
      preferences.viewingToday.value,
      preferences.snapshotDay.value,
    ],
    check,
    { flush: 'post' },
  )
  onMounted(() => {
    mounted = true
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('focus', check)
    window.addEventListener('pageshow', check)
    check()
  })
  onUnmounted(() => {
    mounted = false
    clearTimeout(timer)
    stop()
    document.removeEventListener('visibilitychange', visibility)
    window.removeEventListener('focus', check)
    window.removeEventListener('pageshow', check)
  })
}
