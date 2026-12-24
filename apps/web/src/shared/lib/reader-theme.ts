export const READER_PALETTE_THEMES = ['paper', 'sepia', 'sage', 'night', 'amoled'] as const
export type ReaderPaletteTheme = (typeof READER_PALETTE_THEMES)[number]

export const READER_THEMES = ['auto', ...READER_PALETTE_THEMES] as const
export type ReaderTheme = (typeof READER_THEMES)[number]

export const DEFAULT_READER_THEME: ReaderTheme = 'auto'

const SCHEME_CLASS = {
  paper: 'scheme-paper',
  sepia: 'scheme-sepia',
  sage: 'scheme-paper',
  night: 'dark',
  amoled: 'dark',
} as const satisfies Readonly<Record<ReaderPaletteTheme, string>>

export interface ReaderThemeProps {
  'data-reader-theme'?: ReaderPaletteTheme
  className?: (typeof SCHEME_CLASS)[ReaderPaletteTheme]
}

export function isReaderTheme(value: unknown): value is ReaderTheme {
  return typeof value === 'string' && READER_THEMES.some((entry) => entry === value)
}

export function readerThemeProps(theme: ReaderTheme): ReaderThemeProps {
  return theme === 'auto' ? {} : { 'data-reader-theme': theme, className: SCHEME_CLASS[theme] }
}
