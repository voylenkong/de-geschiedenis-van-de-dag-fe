import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { applyBrowserTheme } from '@/services/theme'
import { useTheme } from '@/composables/useTheme'
import type { Theme } from '@/types/contracts'
import { systemTheme } from './theme-fixtures'

afterEach(() => {
  vi.unstubAllGlobals()
  delete document.documentElement.dataset.theme
  document.documentElement.style.colorScheme = ''
})
describe('browser theme', () => {
  it('auto applies the system preference and reacts to changes', () => {
    const system = systemTheme(false)
    const target = document.createElement('div')
    const stop = applyBrowserTheme('auto', target, system.query)
    expect(target.dataset.theme).toBe('light')
    expect(target.style.colorScheme).toBe('light')
    system.change(true)
    expect(target.dataset.theme).toBe('dark')
    expect(target.style.colorScheme).toBe('dark')
    stop()
    expect(system.media.removeEventListener).toHaveBeenCalledTimes(1)
    expect(target.dataset.theme).toBeUndefined()
    expect(target.style.colorScheme).toBe('')
    system.change(false)
    expect(target.dataset.theme).toBeUndefined()
  })
  it.each(['light', 'dark'] as const)(
    'explicit %s overrides the system and does not subscribe',
    (mode) => {
      const system = systemTheme(mode === 'light')
      const target = document.createElement('div')
      const stop = applyBrowserTheme(mode, target, system.query)
      expect(target.dataset.theme).toBe(mode)
      expect(target.style.colorScheme).toBe(mode)
      expect(system.query).not.toHaveBeenCalled()
      system.change(mode !== 'light')
      expect(target.dataset.theme).toBe(mode)
      stop()
    },
  )
  it('restores previous attributes and native color scheme on cleanup', () => {
    const target = document.createElement('div')
    target.dataset.theme = 'previous'
    target.style.colorScheme = 'light'
    const stop = applyBrowserTheme('dark', target)
    expect(target.dataset.theme).toBe('dark')
    stop()
    expect(target.dataset.theme).toBe('previous')
    expect(target.style.colorScheme).toBe('light')
  })
  it('the root composable reacts to config mode changes and releases its listener', async () => {
    const system = systemTheme()
    vi.stubGlobal('matchMedia', system.query)
    const mode = ref<Theme | undefined>()
    const scope = effectScope()
    scope.run(() => useTheme(() => mode.value))
    expect(document.documentElement.dataset.theme).toBeUndefined()
    mode.value = 'auto'
    await nextTick()
    expect(document.documentElement.dataset.theme).toBe('light')
    system.change(true)
    expect(document.documentElement.dataset.theme).toBe('dark')
    mode.value = 'light'
    await nextTick()
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(system.media.removeEventListener).toHaveBeenCalledTimes(1)
    system.change(false)
    system.change(true)
    expect(document.documentElement.dataset.theme).toBe('light')
    mode.value = 'auto'
    await nextTick()
    expect(document.documentElement.dataset.theme).toBe('dark')
    scope.stop()
    expect(system.media.removeEventListener).toHaveBeenCalledTimes(2)
    expect(document.documentElement.dataset.theme).toBeUndefined()
  })
})
