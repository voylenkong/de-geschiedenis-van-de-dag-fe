import type { Theme } from '@/types/contracts'

export interface SystemColorScheme {
  readonly matches: boolean
  addEventListener(type: 'change', listener: () => void): void
  removeEventListener(type: 'change', listener: () => void): void
}

// One root owner; restore prior DOM state when the config changes or the owner unmounts.
export function applyBrowserTheme(
  theme: Theme,
  target: HTMLElement = document.documentElement,
  system: () => SystemColorScheme = () => window.matchMedia('(prefers-color-scheme: dark)'),
): () => void {
  const priorTheme = target.dataset.theme
  const priorColorScheme = target.style.colorScheme
  const media = theme === 'auto' ? system() : undefined
  function update() {
    const resolved = theme === 'auto' ? (media?.matches ? 'dark' : 'light') : theme
    target.dataset.theme = resolved
    target.style.colorScheme = resolved
  }
  update()
  media?.addEventListener('change', update)
  return () => {
    media?.removeEventListener('change', update)
    if (priorTheme === undefined) delete target.dataset.theme
    else target.dataset.theme = priorTheme
    target.style.colorScheme = priorColorScheme
  }
}
