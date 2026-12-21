export interface LanguageOption {
  id: string
  label: string
}

export function languageOptions(catalogue: readonly { id: number | string; name: string }[], locale: string): LanguageOption[] {
  const collator = new Intl.Collator(locale, { sensitivity: 'base' })
  return catalogue.map((language) => ({ id: String(language.id), label: language.name })).sort((a, b) => collator.compare(a.label, b.label))
}
