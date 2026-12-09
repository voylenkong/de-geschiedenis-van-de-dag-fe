import { vi } from 'vitest'
import type { SystemColorScheme } from '@/services/theme'

export function systemTheme(dark = false) {
  const handlers = new Set<() => void>()
  const media = {
    matches: dark,
    addEventListener: vi.fn<SystemColorScheme['addEventListener']>((_, handler) => {
      handlers.add(handler)
    }),
    removeEventListener: vi.fn<SystemColorScheme['removeEventListener']>((_, handler) => {
      handlers.delete(handler)
    }),
  }
  return {
    media,
    query: vi.fn<() => SystemColorScheme>(() => media),
    change(matches: boolean) {
      media.matches = matches
      handlers.forEach((handler) => handler())
    },
  }
}
