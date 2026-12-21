import { useIntl } from 'react-intl'

export function languageName(code: string, locale: string): string {
  try {
    const name = new Intl.DisplayNames([locale], { type: 'language' }).of(code)
    return name === undefined || name === code ? code.toUpperCase() : name.charAt(0).toLocaleUpperCase(locale) + name.slice(1)
  } catch {
    return code.toUpperCase()
  }
}

export function useLanguageName(code: string): string {
  return languageName(code, useIntl().locale)
}
