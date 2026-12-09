export type TelegramVisualEvent = 'themeChanged' | 'safeAreaChanged' | 'contentSafeAreaChanged'
interface Insets {
  top?: number
  right?: number
  bottom?: number
  left?: number
}
export interface TelegramAppearance {
  platform?: string
  initData?: string
  colorScheme: 'light' | 'dark'
  themeParams: Record<string, string | undefined>
  safeAreaInset?: Insets
  contentSafeAreaInset?: Insets
  onEvent(event: TelegramVisualEvent, callback: () => void): void
  offEvent(event: TelegramVisualEvent, callback: () => void): void
}
declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramAppearance }
  }
}

// Appearance only: launch data is never authentication and is not read as user identity.
export function telegramAppearance(): TelegramAppearance | undefined {
  const app = window.Telegram?.WebApp
  if (
    !app ||
    (!app.initData && (!app.platform || app.platform === 'unknown')) ||
    !['light', 'dark'].includes(app.colorScheme) ||
    typeof app.onEvent !== 'function' ||
    typeof app.offEvent !== 'function' ||
    !app.themeParams
  )
    return
  return app
}
export function applyTelegramAppearance(
  app: TelegramAppearance,
  target: HTMLElement = document.documentElement,
): () => void {
  const priorTheme = target.dataset.theme
  const priorPlatform = target.dataset.platform
  const priorScheme = target.style.colorScheme
  const colors: Record<string, string[]> = {
    bg_color: ['--color-background'],
    secondary_bg_color: ['--color-background-soft', '--color-background-mute'],
    text_color: ['--color-text', '--color-heading'],
    hint_color: ['--color-muted'],
    button_color: ['--color-accent'],
    button_text_color: ['--color-on-accent'],
    section_separator_color: ['--color-border'],
  }
  const properties = [
    ...Object.values(colors).flat(),
    '--telegram-safe-top',
    '--telegram-safe-right',
    '--telegram-safe-bottom',
    '--telegram-safe-left',
  ]
  const prior = new Map(properties.map((key) => [key, target.style.getPropertyValue(key)]))
  function update() {
    target.dataset.platform = 'telegram'
    target.dataset.theme = app.colorScheme
    target.style.colorScheme = app.colorScheme
    for (const [key, variables] of Object.entries(colors)) {
      const color = app.themeParams[key]
      for (const variable of variables) {
        if (typeof color === 'string' && /^#[a-f\d]{6}$/i.test(color))
          target.style.setProperty(variable, color)
        else {
          const original = prior.get(variable)
          if (original) target.style.setProperty(variable, original)
          else target.style.removeProperty(variable)
        }
      }
    }
    for (const side of ['top', 'right', 'bottom', 'left'] as const) {
      const insets = [app.safeAreaInset?.[side], app.contentSafeAreaInset?.[side]]
      const pixels = Math.max(
        0,
        ...insets.map((value) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)),
      )
      target.style.setProperty('--telegram-safe-' + side, pixels + 'px')
    }
  }
  const events: TelegramVisualEvent[] = [
    'themeChanged',
    'safeAreaChanged',
    'contentSafeAreaChanged',
  ]
  update()
  events.forEach((event) => app.onEvent(event, update))
  return () => {
    events.forEach((event) => app.offEvent(event, update))
    for (const [key, value] of prior) {
      if (value) target.style.setProperty(key, value)
      else target.style.removeProperty(key)
    }
    if (priorTheme === undefined) delete target.dataset.theme
    else target.dataset.theme = priorTheme
    if (priorPlatform === undefined) delete target.dataset.platform
    else target.dataset.platform = priorPlatform
    target.style.colorScheme = priorScheme
  }
}
