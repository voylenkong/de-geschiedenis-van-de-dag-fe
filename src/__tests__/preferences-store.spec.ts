import { describe, expect, it, vi } from 'vitest'
import {
  createLocalPreferencesStore,
  PREFERENCES_KEY,
  PreferencesDataError,
  PreferencesStorageError,
} from '@/services/preferences'
import { UnsupportedSchemaVersionError, ValidationError } from '@/utils/validation'
import { memoryStorage, preferences } from './preferences-fixtures'

describe('local preference storage', () => {
  it('distinguishes absence, loads valid preferences and only writes the versioned schema', async () => {
    const storage = memoryStorage()
    const store = createLocalPreferencesStore(() => storage)
    expect(await store.read()).toBeNull()
    await store.write(preferences())
    expect(await store.read()).toEqual(preferences())
    expect(JSON.parse(storage.values.get(PREFERENCES_KEY) ?? '')).toEqual(preferences())
    expect(storage.setItem).toHaveBeenCalledTimes(1)
    expect(storage.removeItem).not.toHaveBeenCalled()
  })
  it.each([
    '',
    '{',
    'null',
    '[]',
    '{}',
    JSON.stringify({ ...preferences(), schemaVersion: 2 }),
    JSON.stringify({ ...preferences(), languages: { en: 'C1' } }),
    JSON.stringify({ ...preferences(), fontSize: 'huge' }),
  ])('does not replace damaged or unknown data: %s', async (raw) => {
    const storage = memoryStorage(raw)
    const store = createLocalPreferencesStore(() => storage)
    await expect(store.read()).rejects.toBeInstanceOf(PreferencesDataError)
    expect(storage.values.get(PREFERENCES_KEY)).toBe(raw)
    expect(storage.setItem).not.toHaveBeenCalled()
    expect(storage.removeItem).not.toHaveBeenCalled()
  })
  it('retains the unsupported-version reason for diagnostics without inventing a migration', async () => {
    const storage = memoryStorage(JSON.stringify({ ...preferences(), schemaVersion: 0 }))
    await expect(createLocalPreferencesStore(() => storage).read()).rejects.toMatchObject({
      reason: expect.any(UnsupportedSchemaVersionError),
    })
  })
  it('resolves localStorage lazily and reports a throwing access getter for each operation', async () => {
    const access = vi.fn<() => Storage>(() => {
      throw new DOMException('Denied', 'SecurityError')
    })
    const store = createLocalPreferencesStore(access)
    expect(access).not.toHaveBeenCalled()
    await expect(store.read()).rejects.toMatchObject({ operation: 'read' })
    await expect(store.write(preferences())).rejects.toMatchObject({ operation: 'write' })
    await expect(store.reset()).rejects.toMatchObject({ operation: 'reset' })
    expect(access).toHaveBeenCalledTimes(3)
  })
  it('reports read failures without converting them into first-run defaults', async () => {
    const storage = memoryStorage(JSON.stringify(preferences()))
    storage.getItem.mockImplementation(() => {
      throw new Error('Unavailable')
    })
    await expect(createLocalPreferencesStore(() => storage).read()).rejects.toBeInstanceOf(
      PreferencesStorageError,
    )
    expect(storage.setItem).not.toHaveBeenCalled()
    expect(storage.removeItem).not.toHaveBeenCalled()
  })
  it('reports failed writes and retains the prior record', async () => {
    const raw = JSON.stringify(preferences())
    const storage = memoryStorage(raw)
    storage.setItem.mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })
    await expect(
      createLocalPreferencesStore(() => storage).write({ ...preferences(), fontSize: 'small' }),
    ).rejects.toMatchObject({ operation: 'write' })
    expect(storage.values.get(PREFERENCES_KEY)).toBe(raw)
  })
  it('rejects invalid writes before calling storage', async () => {
    const storage = memoryStorage()
    await expect(
      createLocalPreferencesStore(() => storage).write({ ...preferences(), languages: {} }),
    ).rejects.toBeInstanceOf(ValidationError)
    expect(storage.setItem).not.toHaveBeenCalled()
  })
  it('reset only removes this application record after an explicit call', async () => {
    const storage = memoryStorage('broken')
    storage.values.set('unrelated-app', 'keep')
    const store = createLocalPreferencesStore(() => storage)
    await expect(store.read()).rejects.toBeInstanceOf(PreferencesDataError)
    expect(storage.removeItem).not.toHaveBeenCalled()
    await store.reset()
    expect(storage.values.has(PREFERENCES_KEY)).toBe(false)
    expect(storage.values.get('unrelated-app')).toBe('keep')
  })
  it('failed reset preserves the damaged data', async () => {
    const storage = memoryStorage('broken')
    storage.removeItem.mockImplementation(() => {
      throw new Error('Denied')
    })
    await expect(createLocalPreferencesStore(() => storage).reset()).rejects.toMatchObject({
      operation: 'reset',
    })
    expect(storage.values.get(PREFERENCES_KEY)).toBe('broken')
  })
})
