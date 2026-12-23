import { useEffect, useMemo, useRef, useState } from 'react'

import {
  DEFAULT_READER_FONT_FAMILY,
  DEFAULT_READER_INLINE_COMMENTS,
  DEFAULT_READER_INLINE_TRANSLATIONS,
  DEFAULT_READER_LINE_HEIGHT,
  DEFAULT_READER_THEME,
  READER_FONT_FAMILIES,
  READER_LINE_HEIGHTS,
  READER_PALETTE_THEMES,
  usePreferenceValues,
  useSavePreference,
  type ReaderFontFamily,
  type ReaderLineHeight,
  type ReaderTheme,
} from '@/features/preferences'
import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import type { ReaderSurfaceSync } from '@/shared/hooks/use-reader-theme'

export interface ReaderAppearanceState {
  theme: ReaderTheme
  lineHeight: ReaderLineHeight
  fontFamily: ReaderFontFamily
  inlineComments: boolean
  inlineTranslations: boolean
}

export interface ReaderAppearanceControls extends ReaderAppearanceState {
  surfaceSync?: ReaderSurfaceSync
  onThemeChange: (theme: ReaderTheme) => void
  onLineHeightChange: (lineHeight: ReaderLineHeight) => void
  onFontFamilyChange: (fontFamily: ReaderFontFamily) => void
  onInlineCommentsChange: (shown: boolean) => void
  onInlineTranslationsChange: (shown: boolean) => void
}

const STORAGE_KEY = 'memox:reader-prefs:v1'

const DEFAULT_STATE: ReaderAppearanceState = {
  theme: DEFAULT_READER_THEME,
  lineHeight: DEFAULT_READER_LINE_HEIGHT,
  fontFamily: DEFAULT_READER_FONT_FAMILY,
  inlineComments: DEFAULT_READER_INLINE_COMMENTS,
  inlineTranslations: DEFAULT_READER_INLINE_TRANSLATIONS,
}

let cachedState: ReaderAppearanceState | null = null

function isValidTheme(value: unknown): value is ReaderTheme {
  return value === 'auto' || (typeof value === 'string' && READER_PALETTE_THEMES.some((entry) => entry === value))
}

function isValidLineHeight(value: unknown): value is ReaderLineHeight {
  return typeof value === 'string' && READER_LINE_HEIGHTS.some((entry) => entry === value)
}

function isValidFontFamily(value: unknown): value is ReaderFontFamily {
  return typeof value === 'string' && READER_FONT_FAMILIES.some((entry) => entry === value)
}

function readCachedState(): ReaderAppearanceState {
  if (cachedState !== null) return cachedState
  if (typeof window === 'undefined') return DEFAULT_STATE
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === null) return DEFAULT_STATE
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const restored: ReaderAppearanceState = {
      theme: isValidTheme(parsed.theme) ? parsed.theme : DEFAULT_READER_THEME,
      lineHeight: isValidLineHeight(parsed.lineHeight) ? parsed.lineHeight : DEFAULT_READER_LINE_HEIGHT,
      fontFamily: isValidFontFamily(parsed.fontFamily) ? parsed.fontFamily : DEFAULT_READER_FONT_FAMILY,
      inlineComments: typeof parsed.inlineComments === 'boolean' ? parsed.inlineComments : DEFAULT_READER_INLINE_COMMENTS,
      inlineTranslations: typeof parsed.inlineTranslations === 'boolean' ? parsed.inlineTranslations : DEFAULT_READER_INLINE_TRANSLATIONS,
    }
    cachedState = restored
    return restored
  } catch {
    return DEFAULT_STATE
  }
}

function writeCachedState(next: ReaderAppearanceState): void {
  cachedState = next
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    return
  }
}

export function clearReaderPreferencesCache(): void {
  cachedState = null
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      return
    }
  }
}

export function useReaderPreferences(database: LocalDatabase | null, ownerId: string): ReaderAppearanceControls {
  const liveDatabase = database !== null && typeof database.onChangeWithCallback === 'function' ? database : null
  const read = usePreferenceValues(liveDatabase)
  const save = useSavePreference(liveDatabase, ownerId)
  const [optimistic, setOptimistic] = useState<ReaderAppearanceState>(readCachedState)
  const pendingRef = useRef<Partial<ReaderAppearanceState>>({})

  const dbValues = read.status === 'ready' ? read.data : null
  const dbTheme = dbValues?.['story.reader.theme']
  const dbLineHeight = dbValues?.['story.reader.line_height']
  const dbFontFamily = dbValues?.['story.reader.font_family']
  const dbInlineComments = dbValues?.['story.reader.inline_comments']
  const dbInlineTranslations = dbValues?.['story.reader.inline_translations']

  useEffect(() => {
    if (dbTheme === undefined || dbLineHeight === undefined || dbFontFamily === undefined || dbInlineComments === undefined || dbInlineTranslations === undefined) return
    const pending = pendingRef.current
    const resolve = <K extends keyof ReaderAppearanceState>(field: K, dbValue: ReaderAppearanceState[K]): ReaderAppearanceState[K] => {
      const wanted = pending[field]
      if (wanted === undefined) return dbValue
      if (dbValue === wanted) {
        delete pending[field]
        return dbValue
      }
      return wanted
    }
    const synced: ReaderAppearanceState = {
      theme: resolve('theme', dbTheme),
      lineHeight: resolve('lineHeight', dbLineHeight),
      fontFamily: resolve('fontFamily', dbFontFamily),
      inlineComments: resolve('inlineComments', dbInlineComments),
      inlineTranslations: resolve('inlineTranslations', dbInlineTranslations),
    }
    writeCachedState(synced)
    setOptimistic((current) =>
      current.theme === synced.theme &&
      current.lineHeight === synced.lineHeight &&
      current.fontFamily === synced.fontFamily &&
      current.inlineComments === synced.inlineComments &&
      current.inlineTranslations === synced.inlineTranslations
        ? current
        : synced,
    )
  }, [dbTheme, dbLineHeight, dbFontFamily, dbInlineComments, dbInlineTranslations])

  const update = <K extends keyof ReaderAppearanceState>(field: K, value: ReaderAppearanceState[K]) => {
    pendingRef.current[field] = value
    setOptimistic((current) => {
      const next = { ...current, [field]: value }
      writeCachedState(next)
      return next
    })
  }

  const storedSurface = dbValues?.['reader.surface']
  const surfaceSync = useMemo<ReaderSurfaceSync>(
    () => ({
      stored: storedSurface,
      save: (surface, onFailed) => save('reader.surface', surface, onFailed),
    }),
    [save, storedSurface],
  )

  return {
    ...optimistic,
    surfaceSync,
    onThemeChange: (theme) => {
      update('theme', theme)
      save('story.reader.theme', theme)
      save('reader.surface', theme === 'sepia' ? 'sepia' : 'default')
    },
    onLineHeightChange: (lineHeight) => {
      update('lineHeight', lineHeight)
      save('story.reader.line_height', lineHeight)
    },
    onFontFamilyChange: (fontFamily) => {
      update('fontFamily', fontFamily)
      save('story.reader.font_family', fontFamily)
    },
    onInlineCommentsChange: (shown) => {
      update('inlineComments', shown)
      save('story.reader.inline_comments', shown)
    },
    onInlineTranslationsChange: (shown) => {
      update('inlineTranslations', shown)
      save('story.reader.inline_translations', shown)
    },
  }
}
