export { useKeyboardMode, useKeyboardModeSetting } from './hooks/use-keyboard-mode'
export { usePreferenceValues, useSavePreference } from './hooks/use-preferences'
export { useReminderSettings, useReminderStatus } from './hooks/use-reminder-settings'
export { readSpeechLanguages, SPEECH_LANGUAGE_TABLES, type SpeechLanguage } from './data/speech-languages'
export { PREFERENCE_TABLES, readPreferences, savePreference } from './data/preferences-repository'
export { DECK_SORT_CHOICES, DEFAULT_DECK_SORT } from './domain/deck-sort'
export type { DeckSort, DeckSortDirection, DeckSortKey } from './domain/deck-sort'
export { DEFAULT_FILL_SEPARATORS, DEFAULT_PAUSE_BETWEEN_CARDS_MS, DEFAULT_PAUSE_MS, DEFAULT_RECALL_TIMER_SECONDS, FILL_SEPARATOR_CHOICES, MAX_PAUSE_MS, PAUSE_STEP_MS, RECALL_TIMER_CHOICES, RECALL_TIMER_MIN_SECONDS } from './domain/game-preference-values'
export type { FillCaseMode, FillSeparator } from './domain/game-preference-values'
export { EXAM_AUDIO_RATES } from './domain/preferences'
export type { PreferenceKey, PreferenceValues } from './domain/preferences'
export {
  DEFAULT_READER_FONT_FAMILY,
  DEFAULT_READER_INLINE_COMMENTS,
  DEFAULT_READER_INLINE_TRANSLATIONS,
  DEFAULT_READER_LINE_HEIGHT,
  DEFAULT_READER_THEME,
  READER_FONT_FAMILIES,
  READER_LINE_HEIGHTS,
  READER_PALETTE_THEMES,
} from './domain/reader-preference-values'
export type { ReaderFontFamily, ReaderLineHeight, ReaderPaletteTheme, ReaderTheme } from './domain/reader-preference-values'
