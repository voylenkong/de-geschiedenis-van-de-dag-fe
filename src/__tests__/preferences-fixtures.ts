import { vi } from 'vitest'
import type { Preferences } from '@/types/contracts'
import { PREFERENCES_KEY } from '@/services/preferences'

export function preferences(): Preferences {
  return { schemaVersion: 1, languages: { nl: 'B2', en: 'A0' }, fontSize: 'large' }
}
export function memoryStorage(initial: string | null = null) {
  const values = new Map<string, string>()
  if (initial !== null) values.set(PREFERENCES_KEY, initial)
  return {
    values,
    getItem: vi.fn<Storage['getItem']>((key) => values.get(key) ?? null),
    setItem: vi.fn<Storage['setItem']>((key, value) => {
      values.set(key, value)
    }),
    removeItem: vi.fn<Storage['removeItem']>((key) => {
      values.delete(key)
    }),
  }
}
