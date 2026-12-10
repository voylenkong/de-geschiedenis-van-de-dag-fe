import { LEVELS, type Level } from '@/types/contracts'
import { isCalendarDate } from '@/utils/dates'
import { BOOTSTRAP_POLICY } from './http'
import { isTelegramEnvironment, type CloudCallback, type TelegramWebApp } from './telegram'

export interface QuizIdentity {
  language: string
  date: string
  level: Level
}
export interface QuizResultsStore {
  read(identity: QuizIdentity): Promise<number | null>
  write(identity: QuizIdentity, score: number): Promise<number>
}
export function quizResultKey(value: QuizIdentity): string {
  if (
    !/^[a-z]{2}$/.test(value.language) ||
    !isCalendarDate(value.date) ||
    !LEVELS.includes(value.level)
  )
    throw new Error('Invalid quiz identity')
  return `history-quiz-${value.language}-${value.date}-${value.level}`
}
function parse(raw: string): number {
  const value: unknown = JSON.parse(raw)
  if (
    typeof value !== 'object' ||
    value === null ||
    !('schemaVersion' in value) ||
    value.schemaVersion !== 1 ||
    !('score' in value) ||
    typeof value.score !== 'number' ||
    !Number.isInteger(value.score) ||
    value.score < 0 ||
    value.score > 3
  )
    throw new Error('Saved quiz result is damaged or unsupported')
  return value.score
}
function record(score: number): string {
  const raw = JSON.stringify({ schemaVersion: 1, score })
  parse(raw)
  return raw
}
export function createLocalQuizResultsStore(
  storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => globalThis.localStorage,
): QuizResultsStore {
  return {
    async read(identity) {
      const raw = storage().getItem(quizResultKey(identity))
      return raw === null ? null : parse(raw)
    },
    async write(identity, score) {
      const key = quizResultKey(identity)
      const previous = storage().getItem(key)
      if (previous !== null) return parse(previous)
      storage().setItem(key, record(score))
      return score
    },
  }
}
export function createCloudQuizResultsStore(
  application: () => TelegramWebApp | undefined = () => window.Telegram?.WebApp,
  timeoutMs: () => number = () => BOOTSTRAP_POLICY.requestTimeoutMs,
): QuizResultsStore {
  function request(
    invoke: (cloud: NonNullable<TelegramWebApp['CloudStorage']>, cb: CloudCallback) => void,
  ): Promise<unknown> {
    return new Promise((resolve, reject) => {
      let done = false
      let timer: ReturnType<typeof setTimeout> | undefined
      const finish: CloudCallback = (error, value) => {
        if (done) return
        done = true
        clearTimeout(timer)
        if (error !== null && error !== undefined) reject(error)
        else resolve(value)
      }
      try {
        const app = application()
        if (!app?.CloudStorage || (app.isVersionAtLeast && !app.isVersionAtLeast('6.9')))
          throw new Error('Telegram CloudStorage is unavailable')
        timer = setTimeout(() => finish(new Error('Quiz storage timed out')), timeoutMs())
        invoke(app.CloudStorage, finish)
      } catch (error) {
        finish(error)
      }
    })
  }
  async function read(identity: QuizIdentity) {
    const raw = await request((cloud, cb) => cloud.getItem(quizResultKey(identity), cb))
    if (typeof raw !== 'string') throw new Error('Invalid CloudStorage result')
    return raw === '' ? null : parse(raw)
  }
  return {
    read,
    async write(identity, score) {
      const raw = record(score)
      const previous = await read(identity)
      if (previous !== null) return previous
      const ok = await request((cloud, cb) => cloud.setItem(quizResultKey(identity), raw, cb))
      if (ok !== true) throw new Error('Quiz result write was not confirmed')
      return score
    },
  }
}
export function createQuizResultsStore(timeoutMs: () => number): QuizResultsStore {
  let selected: QuizResultsStore | undefined
  const store = () =>
    (selected ??= isTelegramEnvironment()
      ? createCloudQuizResultsStore(undefined, timeoutMs)
      : createLocalQuizResultsStore())
  return { read: (id) => store().read(id), write: (id, score) => store().write(id, score) }
}
