export const LEVELS = ['A0', 'A1', 'A2', 'B1', 'B2'] as const
export const FONT_SIZES = ['small', 'medium', 'large'] as const
export type Level = (typeof LEVELS)[number]
export type FontSize = (typeof FONT_SIZES)[number]
export type Theme = 'auto' | 'light' | 'dark'

export interface NetworkPolicy {
  requestTimeoutMs: number
  retryAttempts: number
}
export interface AppConfig {
  schemaVersion: 1
  app: { name: string; defaultLocale: 'en' }
  learning: { availableLevels: Level[]; defaultLevel: 'A1' }
  features: {
    archive: boolean
    quiz: boolean
    pullToRefresh: boolean
    sources: boolean
    fontSizeControl: boolean
  }
  appearance: { theme: Theme; defaultFontSize: FontSize; fontSizes: Record<FontSize, number> }
  network: NetworkPolicy
  maintenance: { enabled: boolean; message: string }
}
export interface ManifestLanguage {
  code: string
  name: string
  dates: string[]
}
export interface Manifest {
  schemaVersion: 1
  generatedAt: string
  languages: ManifestLanguage[]
}
export interface Source {
  title: string
  url: string
}
export interface ImageCredit {
  text: string
  url?: string
}
export interface QuizQuestion {
  question: string
  options: [string, string, string, string]
  correctIndex: 0 | 1 | 2 | 3
}
export interface StoryLevel {
  title: string
  text: string
  moral: string
  quiz: [QuizQuestion, QuizQuestion, QuizQuestion]
}
export interface Story {
  schemaVersion: 1
  language: string
  date: string
  title: string
  description: string
  image: string
  imageCredit?: ImageCredit
  sources: Source[]
  levels: Record<Level, StoryLevel>
}
export interface Preferences {
  schemaVersion: 1
  languages: Record<string, Level>
  fontSize: FontSize
}
