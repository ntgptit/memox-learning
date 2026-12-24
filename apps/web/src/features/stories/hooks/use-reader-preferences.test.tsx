import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  DEFAULT_READER_FONT_FAMILY,
  DEFAULT_READER_INLINE_COMMENTS,
  DEFAULT_READER_INLINE_TRANSLATIONS,
  DEFAULT_READER_LINE_HEIGHT,
  type PreferenceValues,
} from '@/features/preferences'
import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { resetReaderThemeMemory } from '@/shared/hooks/use-reader-theme'
import { DEFAULT_READER_THEME } from '@/shared/lib/reader-theme'

import { clearReaderPreferencesCache, useReaderPreferences } from './use-reader-preferences'

type LivePreferenceRead = { status: 'loading' } | { status: 'ready'; data: PreferenceValues } | { status: 'error'; error: unknown }

const mockRead = vi.fn<() => LivePreferenceRead>()
const mockSave = vi.fn()

vi.mock('@/features/preferences', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/preferences')>()
  return {
    ...actual,
    usePreferenceValues: () => mockRead(),
    useSavePreference: () => mockSave,
  }
})

const fakeDatabase = { onChangeWithCallback: vi.fn(() => () => undefined) } as unknown as LocalDatabase

function makeValues(overrides: Partial<PreferenceValues> = {}): PreferenceValues {
  return {
    'story.reader.theme': DEFAULT_READER_THEME,
    'story.reader.line_height': DEFAULT_READER_LINE_HEIGHT,
    'story.reader.font_family': DEFAULT_READER_FONT_FAMILY,
    'story.reader.inline_comments': DEFAULT_READER_INLINE_COMMENTS,
    'story.reader.inline_translations': DEFAULT_READER_INLINE_TRANSLATIONS,
    'reader.surface': 'default',
    ...overrides,
  } as PreferenceValues
}

describe('useReaderPreferences', () => {
  beforeEach(() => {
    clearReaderPreferencesCache()
    window.localStorage.clear()
    resetReaderThemeMemory()
    mockRead.mockReset()
    mockSave.mockReset()
  })

  afterEach(() => {
    clearReaderPreferencesCache()
  })

  it('applies optimistic updates immediately and ignores stale database emissions while saving', () => {
    mockRead.mockReturnValue({ status: 'ready', data: makeValues({ 'story.reader.theme': 'paper' }) })
    const { result, rerender } = renderHook(() => useReaderPreferences(fakeDatabase, 'user-1'))

    expect(result.current.theme).toBe('paper')

    act(() => {
      result.current.onThemeChange('night')
    })

    expect(result.current.theme).toBe('night')
    expect(mockSave).toHaveBeenCalledWith('story.reader.theme', 'night', expect.any(Function))
    expect(mockSave).toHaveBeenCalledWith('reader.surface', 'default', expect.any(Function))

    mockRead.mockReturnValue({ status: 'ready', data: makeValues({ 'story.reader.theme': 'paper', 'story.reader.font_family': 'serif' }) })
    rerender()
    expect(result.current.theme).toBe('night')
    expect(result.current.fontFamily).toBe('serif')

    mockRead.mockReturnValue({ status: 'ready', data: makeValues({ 'story.reader.theme': 'night', 'story.reader.font_family': 'serif' }) })
    rerender()
    expect(result.current.theme).toBe('night')
  })

  it('turns the per-paragraph translation buttons off at once, saves the choice and keeps it across remounts', () => {
    mockRead.mockReturnValue({ status: 'ready', data: makeValues() })
    const first = renderHook(() => useReaderPreferences(fakeDatabase, 'user-1'))
    expect(first.result.current.inlineTranslations).toBe(true)
    act(() => first.result.current.onInlineTranslationsChange(false))
    expect(first.result.current.inlineTranslations).toBe(false)
    expect(mockSave).toHaveBeenCalledWith('story.reader.inline_translations', false)
    first.unmount()

    mockRead.mockReturnValue({ status: 'loading' })
    const second = renderHook(() => useReaderPreferences(fakeDatabase, 'user-1'))
    expect(second.result.current.inlineTranslations).toBe(false)
  })

  it('keeps the cached theme synchronously across remounts while the database read is loading', () => {
    mockRead.mockReturnValue({ status: 'ready', data: makeValues({ 'story.reader.theme': 'sepia', 'story.reader.line_height': 'relaxed' }) })
    const first = renderHook(() => useReaderPreferences(fakeDatabase, 'user-1'))
    expect(first.result.current.theme).toBe('sepia')
    expect(first.result.current.lineHeight).toBe('relaxed')
    first.unmount()

    mockRead.mockReturnValue({ status: 'loading' })
    const second = renderHook(() => useReaderPreferences(fakeDatabase, 'user-1'))
    expect(second.result.current.theme).toBe('sepia')
    expect(second.result.current.lineHeight).toBe('relaxed')
  })
})
