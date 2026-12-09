import type { AppConfig, Manifest, Story, StoryLevel } from '@/types/contracts'
import { LEVELS } from '@/types/contracts'

// Build an intentionally invalid public example URL without storing credentials.
export function credentialUrl() {
  const url = new URL('https://example.com/')
  url.username = 'example'
  url.password = 'example'
  return url.href
}

export function config(): AppConfig {
  return {
    schemaVersion: 1,
    app: { name: 'TEST APP', defaultLocale: 'en' },
    learning: { availableLevels: [...LEVELS], defaultLevel: 'A1' },
    features: {
      archive: true,
      quiz: true,
      pullToRefresh: true,
      sources: true,
      fontSizeControl: true,
    },
    appearance: {
      theme: 'auto',
      defaultFontSize: 'medium',
      fontSizes: { small: 14, medium: 16, large: 20 },
    },
    network: { requestTimeoutMs: 1000, retryAttempts: 0 },
    maintenance: { enabled: false, message: 'Unavailable.' },
  }
}
export function manifest(): Manifest {
  return {
    schemaVersion: 1,
    generatedAt: '2026-12-07T08:00:00Z',
    languages: [
      { code: 'en', name: 'English', dates: ['2026-12-04', '2026-12-07', '2099-12-31'] },
      { code: 'nl', name: 'Nederlands', dates: ['2026-12-07'] },
    ],
  }
}
export function story(): Story {
  const level = (): StoryLevel => ({
    title: 'TEST — The blue box',
    text: 'FICTIONAL TEST DATA: a blue box is on a table.',
    moral: 'A test box has a test purpose.',
    quiz: [
      { question: 'Colour?', options: ['Blue', 'Red', 'Green', 'White'], correctIndex: 0 },
      { question: 'Where?', options: ['Floor', 'Table', 'Roof', 'Chair'], correctIndex: 1 },
      { question: 'What?', options: ['Bell', 'Book', 'Box', 'Bird'], correctIndex: 2 },
    ],
  })
  return {
    schemaVersion: 1,
    language: 'en',
    date: '2026-12-07',
    title: 'TEST FIXTURE',
    description: 'Not a historical event.',
    image: 'image.webp',
    imageCredit: { text: 'Test fixture credit' },
    sources: [{ title: 'Test source, not historical evidence', url: 'https://example.com/' }],
    levels: { A0: level(), A1: level(), A2: level(), B1: level(), B2: level() },
  }
}
export function jsonResponse(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}
