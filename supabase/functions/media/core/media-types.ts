// The MIME types each checked format may be stored and served as. The browser obeys the type when it opens a file, so a rule
// "text/html, PNG signature" would let a page with a PNG header run as a page. The database refuses such a rule (table check
// media_type_rules_mime_matches_format, migration 20261212220000, which media-types.test.ts compares with this list); the
// function refuses it again so a database without that check never hands such a file to a browser.

import type { SniffFormat } from './sniff.ts'

export const MIME_TYPES_BY_FORMAT: Readonly<Record<SniffFormat, readonly string[]>> = {
  png: ['image/png'],
  jpeg: ['image/jpeg'],
  webp: ['image/webp'],
  mp3: ['audio/mpeg', 'audio/mp3'],
  wav: ['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave'],
  ogg: ['audio/ogg'],
  mp4: ['audio/mp4', 'audio/x-m4a', 'video/mp4'],
  webm: ['audio/webm', 'video/webm'],
  pdf: ['application/pdf'],
}

// The extensions each checked format may be saved under. The public file is <id>.<extension>, so a PNG saved as .html, .js or
// .exe would open as that program once downloaded. Same list as the table check media_type_rules_extension_matches_format
// (migration 20261212220000, compared by media-types.test.ts).
export const EXTENSIONS_BY_FORMAT: Readonly<Record<SniffFormat, readonly string[]>> = {
  png: ['png'],
  jpeg: ['jpg', 'jpeg'],
  webp: ['webp'],
  mp3: ['mp3'],
  wav: ['wav'],
  ogg: ['ogg', 'oga'],
  mp4: ['mp4', 'm4a'],
  webm: ['webm', 'weba'],
  pdf: ['pdf'],
}

const SERVABLE = new Set(Object.values(MIME_TYPES_BY_FORMAT).flat())

/** Whether a file of this checked format may carry this MIME type. */
export function isMimeTypeOf(mimeType: string, format: SniffFormat): boolean {
  return MIME_TYPES_BY_FORMAT[format].includes(mimeType)
}

/** Whether a file with this MIME type may be stored or served at all. */
export function isServableMimeType(mimeType: string): boolean {
  return SERVABLE.has(mimeType)
}

/** Whether a file of this checked format may be saved under this extension. */
export function isExtensionOf(extension: string, format: SniffFormat): boolean {
  return EXTENSIONS_BY_FORMAT[format].includes(extension)
}
