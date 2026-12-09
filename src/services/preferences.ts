import type { Preferences } from '@/types/contracts'
import { parsePreferences } from '@/utils/validation'
import { BOOTSTRAP_POLICY } from './http'
import { isTelegramEnvironment, type CloudCallback, type TelegramWebApp } from './telegram'

export const PREFERENCES_KEY = 'history-of-the-day.preferences'
export const CLOUD_PREFERENCES_KEY = 'history-of-the-day-preferences'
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

export function createCloudPreferencesStore(
  application: () => TelegramWebApp | undefined = () => window.Telegram?.WebApp,
  timeoutMs: () => number = () => BOOTSTRAP_POLICY.requestTimeoutMs,
): PreferencesStore {
  function request(
    operation: PreferencesStorageError['operation'],
    invoke: (app: NonNullable<TelegramWebApp['CloudStorage']>, callback: CloudCallback) => void,
  ): Promise<unknown> {
    return new Promise((resolve, reject) => {
      let settled = false
      let timer: ReturnType<typeof setTimeout> | undefined
      const finish: CloudCallback = (error, value) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        if (error !== null && error !== undefined)
          reject(new PreferencesStorageError(operation, error))
        else resolve(value)
      }
      try {
        const app = application()
        const cloud = app?.CloudStorage
        if (
          !app ||
          !cloud ||
          (typeof app.isVersionAtLeast === 'function' && !app.isVersionAtLeast('6.9')) ||
          typeof cloud.getItem !== 'function' ||
          typeof cloud.getKeys !== 'function' ||
          typeof cloud.setItem !== 'function' ||
          typeof cloud.removeItem !== 'function'
        )
          throw new Error('Telegram CloudStorage is unavailable')
        timer = setTimeout(() => finish(new Error('Telegram CloudStorage timed out')), timeoutMs())
        invoke(cloud, finish)
      } catch (error) {
        finish(error)
      }
    })
  }
  return {
    async read() {
      const keys = await request('read', (cloud, callback) => cloud.getKeys(callback))
      if (!Array.isArray(keys) || !keys.every((key) => typeof key === 'string'))
        throw new PreferencesStorageError('read', 'Invalid CloudStorage key list')
      if (!keys.includes(CLOUD_PREFERENCES_KEY)) return null
      const raw = await request('read', (cloud, callback) =>
        cloud.getItem(CLOUD_PREFERENCES_KEY, callback),
      )
      if (typeof raw !== 'string')
        throw new PreferencesStorageError('read', 'Invalid CloudStorage response')
      try {
        const value: unknown = JSON.parse(raw)
        return parsePreferences(value)
      } catch (error) {
        throw new PreferencesDataError(error)
      }
    },
    async write(preferences) {
      const value = JSON.stringify(parsePreferences(preferences))
      const stored = await request('write', (cloud, callback) =>
        cloud.setItem(CLOUD_PREFERENCES_KEY, value, callback),
      )
      if (stored !== true)
        throw new PreferencesStorageError('write', 'CloudStorage did not confirm the write')
    },
    async reset() {
      const removed = await request('reset', (cloud, callback) =>
        cloud.removeItem(CLOUD_PREFERENCES_KEY, callback),
      )
      if (removed !== true)
        throw new PreferencesStorageError('reset', 'CloudStorage did not confirm removal')
    },
  }
}

// Fix the storage choice on first use; a failed CloudStorage call never selects localStorage.
export function createPreferencesStore(
  timeoutMs: () => number = () => BOOTSTRAP_POLICY.requestTimeoutMs,
): PreferencesStore {
  let selected: PreferencesStore | undefined
  function storage() {
    selected ??= isTelegramEnvironment()
      ? createCloudPreferencesStore(undefined, timeoutMs)
      : createLocalPreferencesStore()
    return selected
  }
  return {
    read: () => storage().read(),
    write: (preferences) => storage().write(preferences),
    reset: () => storage().reset(),
  }
}
