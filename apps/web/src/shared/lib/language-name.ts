export function languageDisplayName(code: string | undefined, locale: string, fallback: string): string {
  if (code === undefined) return fallback
  try {
    return new Intl.DisplayNames([locale], { type: 'language', fallback: 'none' }).of(code) ?? fallback
  } catch {
    return fallback
  }
}

export function localizeLanguageOptions<T extends { label: string; code?: string | undefined }>(options: readonly T[], locale: string): T[] {
  const collator = new Intl.Collator(locale, { sensitivity: 'base' })
  return options.map((option) => ({ ...option, label: languageDisplayName(option.code, locale, option.label) })).sort((a, b) => collator.compare(a.label, b.label))
}
