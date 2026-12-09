import { onScopeDispose, watch } from 'vue'
import type { Theme } from '@/types/contracts'
import { applyBrowserTheme } from '@/services/theme'
import { applyTelegramAppearance, telegramAppearance } from '@/services/telegram'

// Called once by App; useConfig remains the single source of the configured mode.
export function useTheme(theme: () => Theme | undefined) {
  let cleanup: (() => void) | undefined
  watch(
    theme,
    (mode) => {
      cleanup?.()
      const telegram = telegramAppearance()
      cleanup = mode
        ? telegram
          ? applyTelegramAppearance(telegram)
          : applyBrowserTheme(mode)
        : undefined
    },
    { immediate: true, flush: 'post' },
  )
  onScopeDispose(() => cleanup?.())
}
