import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CLOUD_PREFERENCES_KEY,
  PREFERENCES_KEY,
  PreferencesDataError,
  PreferencesStorageError,
  createCloudPreferencesStore,
  createPreferencesStore,
} from '@/services/preferences'
import { initializeTelegram, isTelegramEnvironment, type CloudCallback } from '@/services/telegram'
import { preferences } from './preferences-fixtures'
import { telegramApplication } from './telegram-fixtures'

const originalUrl = window.location.href
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', originalUrl)
  localStorage.clear()
})

describe('Telegram CloudStorage preferences', () => {
  it('uses a valid cloud key, distinguishes empty storage and persists only preferences', async () => {
    const { app, cloud, values } = telegramApplication()
    const store = createCloudPreferencesStore(() => app)
    expect(await store.read()).toBeNull()
    expect(CLOUD_PREFERENCES_KEY).toMatch(/^[A-Za-z0-9_-]{1,128}$/)
    expect(CLOUD_PREFERENCES_KEY).not.toBe(PREFERENCES_KEY)
    await store.write(preferences())
    expect(await store.read()).toEqual(preferences())
    expect(JSON.parse(values.get(CLOUD_PREFERENCES_KEY) ?? '')).toEqual(preferences())
    expect(cloud.setItem).toHaveBeenCalledWith(
      CLOUD_PREFERENCES_KEY,
      JSON.stringify(preferences()),
      expect.any(Function),
    )
    values.set('other-application', 'keep')
    await store.reset()
    expect(values.has(CLOUD_PREFERENCES_KEY)).toBe(false)
    expect(values.get('other-application')).toBe('keep')
  })
  it.each([
    '',
    '{',
    'null',
    '[]',
    '{}',
    ' ',
    JSON.stringify({ ...preferences(), schemaVersion: 999 }),
  ])('does not overwrite damaged or unsupported settings: %s', async (raw) => {
    const { app, values, cloud } = telegramApplication(raw)
    await expect(createCloudPreferencesStore(() => app).read()).rejects.toBeInstanceOf(
      PreferencesDataError,
    )
    expect(values.get(CLOUD_PREFERENCES_KEY)).toBe(raw)
    expect(cloud.setItem).not.toHaveBeenCalled()
    expect(cloud.removeItem).not.toHaveBeenCalled()
  })
  it.each([undefined, null, 0, false, {}])(
    'rejects malformed read responses instead of resetting: %s',
    async (value) => {
      const { app, cloud } = telegramApplication(JSON.stringify(preferences()))
      vi.mocked(cloud.getItem).mockImplementation((_, callback) => callback(null, value))
      await expect(createCloudPreferencesStore(() => app).read()).rejects.toMatchObject({
        operation: 'read',
      })
    },
  )
  it('reports callback errors and synchronous exceptions without treating them as empty storage', async () => {
    const { app, cloud } = telegramApplication(JSON.stringify(preferences()))
    const store = createCloudPreferencesStore(() => app)
    vi.mocked(cloud.getItem).mockImplementationOnce((_, callback) => callback('unavailable'))
    await expect(store.read()).rejects.toBeInstanceOf(PreferencesStorageError)
    vi.mocked(cloud.getItem).mockImplementationOnce(() => {
      throw new Error('SDK failure')
    })
    await expect(store.read()).rejects.toMatchObject({ operation: 'read' })
    expect(await store.read()).toEqual(preferences())
  })
  it.each([undefined, null, {}, ['valid', 1]])(
    'rejects malformed key lists without inventing defaults: %s',
    async (keys) => {
      const { app, cloud } = telegramApplication()
      vi.mocked(cloud.getKeys).mockImplementation((callback) => callback(null, keys))
      await expect(createCloudPreferencesStore(() => app).read()).rejects.toMatchObject({
        operation: 'read',
      })
      expect(cloud.getItem).not.toHaveBeenCalled()
      expect(cloud.setItem).not.toHaveBeenCalled()
    },
  )
  it('preserves old data after failed writes and removals, and permits explicit retries', async () => {
    const old = JSON.stringify(preferences())
    const { app, cloud, values } = telegramApplication(old)
    const store = createCloudPreferencesStore(() => app)
    const next = { ...preferences(), fontSize: 'small' as const }
    vi.mocked(cloud.setItem).mockImplementationOnce((_, __, callback) => callback('denied'))
    await expect(store.write(next)).rejects.toMatchObject({ operation: 'write' })
    expect(values.get(CLOUD_PREFERENCES_KEY)).toBe(old)
    await store.write(next)
    expect(await store.read()).toEqual(next)
    vi.mocked(cloud.removeItem).mockImplementationOnce((_, callback) => callback('denied'))
    await expect(store.reset()).rejects.toMatchObject({ operation: 'reset' })
    expect(values.has(CLOUD_PREFERENCES_KEY)).toBe(true)
    await store.reset()
    expect(await store.read()).toBeNull()
  })
  it.each([false, undefined, 'true', 1])(
    'requires explicit successful write/reset acknowledgement: %s',
    async (value) => {
      const { app, cloud } = telegramApplication()
      const store = createCloudPreferencesStore(() => app)
      vi.mocked(cloud.setItem).mockImplementation((_, __, callback) => callback(null, value))
      vi.mocked(cloud.removeItem).mockImplementation((_, callback) => callback(null, value))
      await expect(store.write(preferences())).rejects.toMatchObject({ operation: 'write' })
      await expect(store.reset()).rejects.toMatchObject({ operation: 'reset' })
    },
  )
  it('times out a missing callback and ignores a late reply', async () => {
    vi.useFakeTimers()
    const { app, cloud } = telegramApplication()
    let reply: CloudCallback | undefined
    vi.mocked(cloud.getKeys).mockImplementation((callback) => {
      reply = callback
    })
    const store = createCloudPreferencesStore(
      () => app,
      () => 1000,
    )
    const result = store.read().catch((error: unknown) => error)
    await vi.advanceTimersByTimeAsync(1000)
    expect(await result).toMatchObject({ operation: 'read' })
    reply?.(null, JSON.stringify(preferences()))
    expect(vi.getTimerCount()).toBe(0)
  })
  it('rejects unsupported clients, missing SDK and missing CloudStorage', async () => {
    const { app, cloud } = telegramApplication()
    app.isVersionAtLeast = () => false
    await expect(createCloudPreferencesStore(() => app).read()).rejects.toMatchObject({
      operation: 'read',
    })
    expect(cloud.getItem).not.toHaveBeenCalled()
    app.isVersionAtLeast = () => true
    app.CloudStorage = undefined
    await expect(createCloudPreferencesStore(() => app).write(preferences())).rejects.toMatchObject(
      { operation: 'write' },
    )
    await expect(createCloudPreferencesStore(() => undefined).reset()).rejects.toMatchObject({
      operation: 'reset',
    })
  })
  it('validates writes before invoking the bridge', async () => {
    const { app, cloud } = telegramApplication()
    await expect(
      createCloudPreferencesStore(() => app).write({ ...preferences(), languages: {} }),
    ).rejects.toThrow('expected at least one selected language')
    expect(cloud.setItem).not.toHaveBeenCalled()
  })
})

describe('storage selection and Telegram launch', () => {
  it('uses localStorage in ordinary web even when the SDK stub exists', async () => {
    const { app, cloud } = telegramApplication()
    app.initData = ''
    app.platform = 'unknown'
    vi.stubGlobal('Telegram', { WebApp: app })
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences()))
    expect(isTelegramEnvironment()).toBe(false)
    const store = createPreferencesStore()
    expect(await store.read()).toEqual(preferences())
    expect(cloud.getItem).not.toHaveBeenCalled()
    initializeTelegram()
    expect(app.ready).not.toHaveBeenCalled()
  })
  it('never accesses localStorage for cloud failures, reset or unavailable APIs', async () => {
    const { app, cloud } = telegramApplication()
    vi.stubGlobal('Telegram', { WebApp: app })
    const local = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('No local fallback')
    })
    const store = createPreferencesStore()
    vi.mocked(cloud.getKeys).mockImplementationOnce((callback) => callback('offline'))
    await expect(store.read()).rejects.toMatchObject({ operation: 'read' })
    await store.write(preferences())
    await store.reset()
    app.CloudStorage = undefined
    await expect(store.read()).rejects.toMatchObject({ operation: 'read' })
    vi.stubGlobal('Telegram', undefined)
    await expect(store.read()).rejects.toMatchObject({ operation: 'read' })
    expect(local).not.toHaveBeenCalled()
  })
  it('does not use appearance validity to choose a storage system', async () => {
    vi.stubGlobal('Telegram', { WebApp: { platform: 'ios' } })
    const local = vi.spyOn(Storage.prototype, 'getItem')
    await expect(createPreferencesStore().read()).rejects.toMatchObject({ operation: 'read' })
    expect(local).not.toHaveBeenCalled()
  })
  it('keeps a failed SDK launch in Telegram mode using URL hints', async () => {
    window.history.replaceState(null, '', '#tgWebAppPlatform=android')
    vi.stubGlobal('Telegram', undefined)
    const local = vi.spyOn(Storage.prototype, 'getItem')
    expect(isTelegramEnvironment()).toBe(true)
    expect(() => initializeTelegram()).toThrow('SDK is unavailable')
    await expect(createPreferencesStore().read()).rejects.toMatchObject({ operation: 'read' })
    expect(local).not.toHaveBeenCalled()
  })
  it('signals ready inside Telegram and propagates bridge failure for Retry', () => {
    const { app } = telegramApplication()
    vi.stubGlobal('Telegram', { WebApp: app })
    initializeTelegram()
    expect(app.ready).toHaveBeenCalledOnce()
    app.ready = () => {
      throw new Error('Bridge unavailable')
    }
    expect(() => initializeTelegram()).toThrow('Bridge unavailable')
  })
})
