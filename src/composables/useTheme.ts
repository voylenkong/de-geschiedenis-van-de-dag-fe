import { onScopeDispose, watch } from 'vue'
import type { Theme } from '@/types/contracts'
import { applyBrowserTheme } from '@/services/theme'
import {
  applyTelegramAppearance,
  isTelegramEnvironment,
  telegramAppearance,
} from '@/services/telegram'

// Called once by App; useConfig remains the single source of the configured mode.
export function useTheme(theme: () => Theme | undefined) {
  let cleanup: (() => void) | undefined
  watch(
    theme,
    (mode) => {
      cleanup?.()
      const telegram = telegramAppearance()
      cleanup = telegram
        ? applyTelegramAppearance(telegram)
        : mode && !isTelegramEnvironment()
          ? applyBrowserTheme(mode)
          : undefined
    },
    { immediate: true, flush: 'post' },
  )
  onScopeDispose(() => cleanup?.())
}
