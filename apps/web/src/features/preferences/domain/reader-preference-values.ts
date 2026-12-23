export const READER_THEMES = ['auto', 'paper', 'sepia', 'sage', 'night', 'amoled'] as const
export type ReaderTheme = (typeof READER_THEMES)[number]

export const READER_PALETTE_THEMES = ['paper', 'sepia', 'sage', 'night', 'amoled'] as const
export type ReaderPaletteTheme = (typeof READER_PALETTE_THEMES)[number]

export const READER_LINE_HEIGHTS = ['compact', 'normal', 'relaxed'] as const
export type ReaderLineHeight = (typeof READER_LINE_HEIGHTS)[number]

export const READER_FONT_FAMILIES = ['sans', 'serif'] as const
export type ReaderFontFamily = (typeof READER_FONT_FAMILIES)[number]

export const READER_SURFACES = ['default', 'sepia'] as const
export type ReaderSurfaceMode = (typeof READER_SURFACES)[number]

export const DEFAULT_READER_THEME: ReaderTheme = 'auto'
export const DEFAULT_READER_SURFACE: ReaderSurfaceMode = 'default'
export const DEFAULT_READER_LINE_HEIGHT: ReaderLineHeight = 'normal'
export const DEFAULT_READER_FONT_FAMILY: ReaderFontFamily = 'sans'
export const DEFAULT_READER_INLINE_COMMENTS = true
export const DEFAULT_READER_INLINE_TRANSLATIONS = true

export function isReaderTheme(value: unknown): value is ReaderTheme {
  return typeof value === 'string' && READER_THEMES.some((entry) => entry === value)
}

export function isReaderLineHeight(value: unknown): value is ReaderLineHeight {
  return typeof value === 'string' && READER_LINE_HEIGHTS.some((entry) => entry === value)
}

export function isReaderFontFamily(value: unknown): value is ReaderFontFamily {
  return typeof value === 'string' && READER_FONT_FAMILIES.some((entry) => entry === value)
}

export function isReaderSurface(value: unknown): value is ReaderSurfaceMode {
  return typeof value === 'string' && READER_SURFACES.some((entry) => entry === value)
}
