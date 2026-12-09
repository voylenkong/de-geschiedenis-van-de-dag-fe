import { vi } from 'vitest'
import type {
  TelegramAppearance,
  TelegramCloudStorage,
  TelegramVisualEvent,
} from '@/services/telegram'

export function telegramApplication(raw?: string) {
  const values = new Map<string, string>()
  const handlers = new Map<TelegramVisualEvent, Set<() => void>>()
  const cloud: TelegramCloudStorage = {
    getKeys: vi.fn<TelegramCloudStorage['getKeys']>((callback) =>
      callback(null, [...values.keys()]),
    ),
    getItem: vi.fn<TelegramCloudStorage['getItem']>((key, callback) =>
      callback(null, values.get(key) ?? ''),
    ),
    setItem: vi.fn<TelegramCloudStorage['setItem']>((key, value, callback) => {
      values.set(key, value)
      callback(null, true)
    }),
    removeItem: vi.fn<TelegramCloudStorage['removeItem']>((key, callback) => {
      values.delete(key)
      callback(null, true)
    }),
  }
  if (raw !== undefined) values.set('history-of-the-day-preferences', raw)
  const app: TelegramAppearance = {
    platform: 'android',
    initData: 'test-launch-only',
    ready: vi.fn<() => void>(),
    isVersionAtLeast: vi.fn<(version: string) => boolean>(() => true),
    CloudStorage: cloud,
    colorScheme: 'dark',
    themeParams: { bg_color: '#17212b', text_color: '#ffffff', button_color: '#58a9e8' },
    onEvent: vi.fn<TelegramAppearance['onEvent']>((event, callback) => {
      if (!handlers.has(event)) handlers.set(event, new Set())
      handlers.get(event)?.add(callback)
    }),
    offEvent: vi.fn<TelegramAppearance['offEvent']>((event, callback) =>
      handlers.get(event)?.delete(callback),
    ),
  }
  return {
    app,
    cloud,
    values,
    fire: (event: TelegramVisualEvent) => handlers.get(event)?.forEach((f) => f()),
  }
}
