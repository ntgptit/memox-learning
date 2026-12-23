import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { stripInlineEmphasis } from '../primitives/book-inline-text.tsx'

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
  if (source !== undefined && host.repeatedTranslation === 'hide') {
    const cleanSource = stripInlineEmphasis(source).trim()
    const cleanTr = stripInlineEmphasis(raw).trim()
    if (cleanSource.length > 0 && cleanTr === cleanSource) return undefined
  }
  return raw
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
