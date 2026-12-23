export function recentFirst<T>(items: readonly T[], recentFormatId: string | null, formatIdOf: (item: T) => string): T[] {
  const recent = items.filter((item) => formatIdOf(item) === recentFormatId)
  return recent.length === 0 ? [...items] : [...recent, ...items.filter((item) => formatIdOf(item) !== recentFormatId)]
}

export function defaultFormat<F extends { id: string }>(formats: readonly F[], chosenId: string | null, recentFormatId: string | null): F | null {
  return formats.find((format) => format.id === chosenId) ?? recentFirst(formats, recentFormatId, (format) => format.id)[0] ?? null
}
