export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) {
    return false
  }
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value
}

export function localDate(date = new Date()): string {
  if (!Number.isFinite(date.valueOf())) throw new Error('Invalid local date')
  return [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

export function isFutureDate(date: string, today = localDate()): boolean {
  if (!isCalendarDate(date) || !isCalendarDate(today)) throw new Error('Invalid calendar date')
  return date > today
}
