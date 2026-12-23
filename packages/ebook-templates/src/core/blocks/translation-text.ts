import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { stripInlineEmphasis } from '../primitives/book-inline-text.tsx'

const BLANK_MARK_RE = /\{\{blank(?::[^}]*)?\}\}/g

/** A sentence that is one blank has nothing to translate: "({{blank}})." */
function isOnlyBlanks(text: string): boolean {
  const words = text.replace(BLANK_MARK_RE, '')
  return words.length < text.length && !/[\p{L}\p{N}]/u.test(words)
}

/** `repeated: 'hide'` drops a translation written exactly like its source; a kit may ask for that everywhere. */
export function resolveTranslation(
  host: EbookRuntimeHost,
  key: string,
  source?: string,
  options?: { alwaysShow?: boolean; repeated?: 'hide' },
): string | undefined {
  if (!host.showTranslation && options?.alwaysShow !== true) return undefined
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
): { source?: string; translated?: string } {
  const translated = resolveTranslation(host, key, source, { repeated: 'hide' })
  if (source === undefined) return { translated }
  return { source, translated }
}
