import { explanationLangAttrs, type PrintedLangAttrs, type BilingualParts } from '../explanation/lang-attrs.ts'
import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { stripInlineEmphasis } from '../primitives/book-inline-text.tsx'

const BLANK_MARK_RE = /\{\{blank(?::[^}]*)?\}\}/g

/** A sentence that is one blank has nothing to translate: "({{blank}})." */
function isOnlyBlanks(text: string): boolean {
  const words = text.replace(BLANK_MARK_RE, '')
  return words.length < text.length && !/[\p{L}\p{N}]/u.test(words)
}

/** An explanation is part of the page, so it does not follow the translation switch. `repeated: 'hide'` drops a translation written exactly like its source; a kit may ask for that everywhere. */
export function resolveTranslation(
  host: EbookRuntimeHost,
  key: string,
  source?: string,
  options?: { alwaysShow?: boolean; repeated?: 'hide' },
): string | undefined {
  const isExplanation = host.explanationLanguages?.has(key) === true
  if (!host.showTranslation && options?.alwaysShow !== true && !isExplanation) return undefined
  const raw = host.translations[key]
  if (raw === undefined) return undefined
  if (options?.repeated === 'hide' && raw === source) return undefined
  const hidesRepeated = host.translationPolicy?.repeated === 'hide'
  if (hidesRepeated && isOnlyBlanks(raw)) return undefined
  if (source !== undefined && hidesRepeated) {
    const cleanSource = stripInlineEmphasis(source).trim()
    const cleanTr = stripInlineEmphasis(raw).trim()
    if (cleanSource.length > 0 && cleanTr === cleanSource) return undefined
  }
  return raw
}

/** Translation of a printed title, for the kits that draw one. */
export function titleTranslation(host: EbookRuntimeHost, key: string, title: string | undefined): string | undefined {
  return title === undefined || host.translationPolicy?.titles !== 'below' ? undefined : resolveTranslation(host, key, title)
}

export function bilingualText(
  host: EbookRuntimeHost,
  source: string | undefined,
  key: string,
): BilingualParts {
  const explanationLang = host.explanationLanguages?.get(key)
  const translated = resolveTranslation(host, key, source, { repeated: 'hide' })
  if (source === undefined) return { translated }
  return explanationLang === undefined ? { source, translated } : { source, translated, explanationLang }
}

/** Language and mark of the printed text behind a key; nothing for the language being learnt. */
export function explanationAttrs(host: EbookRuntimeHost, key: string): PrintedLangAttrs {
  return explanationLangAttrs(host.explanationLanguages?.get(key))
}

/** Language a translated text is written in: an explanation the picked language lacks is still in the printed one. */
export function translationLangOf(host: EbookRuntimeHost, key: string): string | undefined {
  return host.explanationLanguages?.get(key) ?? host.translationLang
}
