import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import {
  applyTelegramAppearance,
  telegramAppearance,
  type TelegramAppearance,
  type TelegramVisualEvent,
} from '@/services/telegram'
import { useTheme } from '@/composables/useTheme'
import type { Theme } from '@/types/contracts'
import { displayDate } from '@/utils/displayDate'

function telegram() {
  const handlers = new Map<TelegramVisualEvent, Set<() => void>>()
  const app: TelegramAppearance = {
    initData: 'visual-test-only',
    platform: 'ios',
    colorScheme: 'dark',
    themeParams: {
      bg_color: '#161618',
      text_color: '#eeeeee',
      button_color: '#70bfff',
      hint_color: '#aaaaaa',
    },
    safeAreaInset: { top: 24, bottom: 20 },
    contentSafeAreaInset: { top: 56, bottom: 32, left: 8, right: 8 },
    onEvent: vi.fn<TelegramAppearance['onEvent']>((event, handler) => {
      if (!handlers.has(event)) handlers.set(event, new Set())
      handlers.get(event)?.add(handler)
    }),
    offEvent: vi.fn<TelegramAppearance['offEvent']>((event, handler) => {
      handlers.get(event)?.delete(handler)
    }),
  }
  return {
    app,
    fire: (event: TelegramVisualEvent) => {
      handlers.get(event)?.forEach((handler) => handler())
    },
  }
}
afterEach(() => {
  vi.unstubAllGlobals()
  document.documentElement.removeAttribute('style')
  delete document.documentElement.dataset.theme
  delete document.documentElement.dataset.platform
})
describe('Telegram appearance only', () => {
  it('does not classify a plain browser SDK instance as a Telegram launch', () => {
    const { app } = telegram()
    vi.stubGlobal('Telegram', { WebApp: { ...app, initData: '', platform: 'unknown' } })
    expect(telegramAppearance()).toBeUndefined()
    vi.stubGlobal('Telegram', { WebApp: app })
    expect(telegramAppearance()).toBe(app)
  })
  it('applies native colors, safe intersections, and theme/inset updates', () => {
    const { app, fire } = telegram()
    const target = document.createElement('div')
    const stop = applyTelegramAppearance(app, target)
    expect(target.dataset.platform).toBe('telegram')
    expect(target.dataset.theme).toBe('dark')
    expect(target.style.getPropertyValue('--color-background')).toBe('#161618')
    expect(target.style.getPropertyValue('--telegram-safe-top')).toBe('56px')
    expect(target.style.getPropertyValue('--telegram-safe-bottom')).toBe('32px')
    app.colorScheme = 'light'
    app.themeParams.bg_color = '#ffffff'
    fire('themeChanged')
    expect(target.dataset.theme).toBe('light')
    expect(target.style.getPropertyValue('--color-background')).toBe('#ffffff')
    app.contentSafeAreaInset = { top: 70, bottom: 40 }
    fire('contentSafeAreaChanged')
    expect(target.style.getPropertyValue('--telegram-safe-top')).toBe('70px')
    expect(target.style.getPropertyValue('--telegram-safe-bottom')).toBe('40px')
    stop()
    expect(app.offEvent).toHaveBeenCalledTimes(3)
    expect(target.dataset.platform).toBeUndefined()
    expect(target.dataset.theme).toBeUndefined()
    expect(target.style.getPropertyValue('--color-background')).toBe('')
    fire('themeChanged')
    expect(target.dataset.theme).toBeUndefined()
  })
  it('validates colors/insets and restores earlier inline styles on cleanup', () => {
    const { app } = telegram()
    const target = document.createElement('div')
    target.style.setProperty('--color-background', '#123456')
    app.themeParams.bg_color = 'url(https://example.com/tracking)'
    app.safeAreaInset = { top: NaN, bottom: -10 }
    app.contentSafeAreaInset = {}
    const stop = applyTelegramAppearance(app, target)
    expect(target.style.getPropertyValue('--color-background')).toBe('#123456')
    expect(target.style.getPropertyValue('--telegram-safe-top')).toBe('0px')
    expect(target.style.getPropertyValue('--telegram-safe-bottom')).toBe('0px')
    stop()
    expect(target.style.getPropertyValue('--color-background')).toBe('#123456')
  })
  it('takes priority over configured light and browser dark/light observers', async () => {
    const { app, fire } = telegram()
    vi.stubGlobal('Telegram', { WebApp: app })
    const system = vi.fn<() => never>(() => {
      throw new Error('Browser preference must not override Telegram')
    })
    vi.stubGlobal('matchMedia', system)
    const mode = ref<Theme>('light')
    const scope = effectScope()
    scope.run(() => useTheme(() => mode.value))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(system).not.toHaveBeenCalled()
    app.colorScheme = 'light'
    fire('themeChanged')
    expect(document.documentElement.dataset.theme).toBe('light')
    mode.value = 'dark'
    await nextTick()
    expect(document.documentElement.dataset.theme).toBe('light')
    scope.stop()
    expect(app.offEvent).toHaveBeenCalledTimes(6)
  })
})
describe('civil display date', () => {
  it('formats the chosen civil day instead of converting local today through UTC', () => {
    expect(displayDate('2026-12-07')).toBe('7 December 2026')
    expect(displayDate('2024-02-29')).toBe('29 February 2024')
    expect(() => displayDate('2026-02-30')).toThrow('expected existing date')
  })
})
