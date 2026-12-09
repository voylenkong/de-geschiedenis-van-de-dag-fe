import { computed, onScopeDispose, readonly, ref, watch, type Ref } from 'vue'

const THRESHOLD = 64
export function usePullToRefresh(
  target: Ref<HTMLElement | null>,
  enabled: () => boolean,
  refresh: () => void,
  scrollTop: () => number = () => Math.max(window.scrollY, document.documentElement.scrollTop),
) {
  const distance = ref(0)
  const armed = computed(() => distance.value >= THRESHOLD)
  let start: { x: number; y: number } | null = null
  function reset() {
    start = null
    distance.value = 0
  }
  const stop = watch(
    [target, enabled],
    ([element, active], _, cleanup) => {
      reset()
      if (!element || !active) return
      function begin(event: TouchEvent) {
        reset()
        const touch = event.touches[0]
        if (!touch || event.touches.length !== 1 || scrollTop() > 0) return
        if (
          event.target instanceof Element &&
          event.target.closest('button:not(.read-story), a, input, select, summary, dialog')
        )
          return
        start = { x: touch.clientX, y: touch.clientY }
      }
      function move(event: TouchEvent) {
        if (!start) return
        const touch = event.touches[0]
        if (!touch || event.touches.length !== 1 || scrollTop() > 0) {
          reset()
          return
        }
        const dy = touch.clientY - start.y
        const dx = Math.abs(touch.clientX - start.x)
        if (dy < 0 || (dx > 8 && dx >= dy)) {
          reset()
          return
        }
        if (dy > 8 && dy > dx * 1.2) {
          if (event.cancelable) event.preventDefault()
          distance.value = Math.min(120, dy / 2)
        }
      }
      function end(event: TouchEvent) {
        const ready = armed.value && event.touches.length === 0
        reset()
        if (ready && enabled() && scrollTop() <= 0) refresh()
      }
      element.addEventListener('touchstart', begin, { passive: true })
      element.addEventListener('touchmove', move, { passive: false })
      element.addEventListener('touchend', end)
      element.addEventListener('touchcancel', reset)
      cleanup(() => {
        element.removeEventListener('touchstart', begin)
        element.removeEventListener('touchmove', move)
        element.removeEventListener('touchend', end)
        element.removeEventListener('touchcancel', reset)
        reset()
      })
    },
    { immediate: true, flush: 'post' },
  )
  onScopeDispose(stop)
  return { distance: readonly(distance), armed }
}
