import type { NetworkPolicy } from '@/types/contracts'
import { ValidationError } from '@/utils/validation'

export type Fetcher = (input: string, init: RequestInit) => Promise<Response>
export const BOOTSTRAP_POLICY: Readonly<NetworkPolicy> = Object.freeze({
  requestTimeoutMs: 10000,
  retryAttempts: 2,
})
export class HttpError extends Error {
  constructor(public readonly status: number) {
    super('HTTP request failed (' + status + ')')
    this.name = 'HttpError'
  }
}
export class RequestTimeoutError extends Error {
  constructor() {
    super('Request timed out')
    this.name = 'RequestTimeoutError'
  }
}
function retryable(error: unknown): boolean {
  if (error instanceof ValidationError || error instanceof SyntaxError) return false
  if (error instanceof HttpError)
    return error.status === 408 || error.status === 429 || error.status >= 500
  return true
}
export function createHttpClient(fetcher: Fetcher = (url, init) => globalThis.fetch(url, init)) {
  return {
    async json<T>(
      url: string,
      parse: (value: unknown) => T,
      policy: Readonly<NetworkPolicy>,
    ): Promise<T> {
      for (let attempt = 0; ; attempt++) {
        const controller = new AbortController()
        let timer: ReturnType<typeof setTimeout> | undefined
        try {
          const work = (async () => {
            const response = await fetcher(url, { cache: 'no-store', signal: controller.signal })
            if (!response.ok) throw new HttpError(response.status)
            const value: unknown = await response.json()
            return parse(value)
          })()
          const timeout = new Promise<never>((_, reject) => {
            timer = setTimeout(() => {
              reject(new RequestTimeoutError())
              controller.abort()
            }, policy.requestTimeoutMs)
          })
          return await Promise.race([work, timeout])
        } catch (error) {
          if (attempt >= policy.retryAttempts || !retryable(error)) throw error
        } finally {
          clearTimeout(timer)
        }
      }
    },
  }
}
