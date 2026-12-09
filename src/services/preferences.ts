import type { Preferences } from '@/types/contracts'
import { parsePreferences } from '@/utils/validation'

export const PREFERENCES_KEY = 'history-of-the-day.preferences'
export interface PreferencesStore {
  read(): Promise<Preferences | null>
  write(preferences: Preferences): Promise<void>
  reset(): Promise<void>
}
export class PreferencesStorageError extends Error {
  constructor(
    public readonly operation: 'read' | 'write' | 'reset',
    public readonly reason: unknown,
  ) {
    super('Could not ' + operation + ' preferences')
    this.name = 'PreferencesStorageError'
  }
}
export class PreferencesDataError extends Error {
  constructor(public readonly reason: unknown) {
    super('Saved preferences are damaged or unsupported')
    this.name = 'PreferencesDataError'
  }
}

// Resolve storage lazily: even accessing localStorage may throw a SecurityError.
// The asynchronous interface can support CloudStorage later without coupling Vue to it.
export function createLocalPreferencesStore(
  storage: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = () =>
    globalThis.localStorage,
): PreferencesStore {
  return {
    async read() {
      let raw: string | null
      try {
        raw = storage().getItem(PREFERENCES_KEY)
      } catch (error) {
        throw new PreferencesStorageError('read', error)
      }
      if (raw === null) return null
      try {
        const value: unknown = JSON.parse(raw)
        return parsePreferences(value)
      } catch (error) {
        throw new PreferencesDataError(error)
      }
    },
    async write(preferences) {
      const validated = parsePreferences(preferences)
      try {
        storage().setItem(PREFERENCES_KEY, JSON.stringify(validated))
      } catch (error) {
        throw new PreferencesStorageError('write', error)
      }
    },
    async reset() {
      try {
        storage().removeItem(PREFERENCES_KEY)
      } catch (error) {
        throw new PreferencesStorageError('reset', error)
      }
    },
  }
}
