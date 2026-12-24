import {
  DEFAULT_FILL_SEPARATORS,
  DEFAULT_PAUSE_BETWEEN_CARDS_MS,
  DEFAULT_PAUSE_MS,
  DEFAULT_RECALL_TIMER_SECONDS,
  isCaseSensitiveByLanguage,
  isFillCaseMode,
  isFillSeparators,
  isPauseMs,
  isRecallTimerSeconds,
  readRecallTimerSeconds,
  type FillCaseMode,
  type FillSeparator,
} from './game-preference-values'
import { DEFAULT_DECK_SORT, isDeckSort, type DeckSort } from './deck-sort'
import {
  DEFAULT_READER_FONT_FAMILY,
  DEFAULT_READER_INLINE_COMMENTS,
  DEFAULT_READER_INLINE_TRANSLATIONS,
  DEFAULT_READER_LINE_HEIGHT,
  DEFAULT_READER_SURFACE,
  isReaderFontFamily,
  isReaderLineHeight,
  isReaderSurface,
  type ReaderFontFamily,
  type ReaderLineHeight,
  type ReaderSurfaceMode,
} from './reader-preference-values'
import { DEFAULT_PRONUNCIATION_RULES, isPronunciationRule, type PronunciationRule } from '@/features/audio'
import { DEFAULT_LOCALE, isAppLocale, type AppLocale } from '@/l10n/locales'
import { DEFAULT_APP_THEME, isAppTheme, type AppTheme } from '@/shared/lib/app-theme'
import { isCardFontModifiers } from '@/shared/lib/card-font'
import { DEFAULT_KEYBOARD_MODE, isKeyboardMode, type KeyboardMode } from '@/shared/lib/keyboard-mode'
import { DEFAULT_READER_THEME, isReaderTheme, type ReaderTheme } from '@/shared/lib/reader-theme'
import { DEFAULT_TEXT_SIZE, isTextSize, readTextSize, type TextSize } from '@/shared/lib/text-size'
import { DEFAULT_SPEECH_RATE, isSpeechRate, isVoiceChoices } from '@/shared/lib/speech'
import {
  DEFAULT_REMINDER_WINDOWS_SETTING,
  DEFAULT_REVIEW_GAME,
  DEFAULT_SINGLE_GAME_SELECTION,
  isReminderWindowsSetting,
  isRepeatOrder,
  isSingleGameSelection,
  REVIEW_GAMES,
  type ReminderWindowSetting,
  type RepeatOrder,
  type ReviewGameKind,
  type SingleGameSelection,
} from '@/features/srs'

export type ThemeChoice = 'system' | 'light' | 'dark'
export type UiLocale = AppLocale

export interface PreferenceValues {
  'appearance.theme': ThemeChoice
  'appearance.app_theme': AppTheme
  'appearance.text_size': TextSize
  'ui.locale': UiLocale
  'srs.repeat_order': RepeatOrder
  'game.single.selection_mode': SingleGameSelection
  'game.autoplay.pause_ms': number
  'game.autoplay.pause_between_cards_ms': number
  'game.autoplay.repeat': boolean
  'game.recall.timer_seconds': number
  'game.fill.separators': FillSeparator[]
  'game.fill.case_mode': FillCaseMode
  'game.fill.case_sensitive': Record<string, boolean>
  'game.fill.device_keyboard': boolean
  'input.keyboard.mode': KeyboardMode
  'game.review.swipe_hint_seen': boolean
  'game.speech_rate_hint_seen': boolean
  'game.recall_hint_seen': boolean
  'game.fill_right_hint_seen': boolean
  'game.forget_hint_seen': boolean
  'game.check_hint_seen': boolean
  'game.card_font': Record<string, number>
  'review.last_game': ReviewGameKind
  'speech.auto_read': boolean
  'speech.rate': number
  'speech.skip_rules': PronunciationRule[]
  'speech.voices': Record<string, string>
  'deck.list.sort': DeckSort
  'card.duplicates.check': boolean
  'card.duplicates.all_decks': boolean
  'exam.audio_autoplay': boolean
  'exam.audio_rate': number
  'exam.start.mode': 'mock' | 'practice' | null
  'exam.practice.timed': boolean | null
  'exam.practice.auto_submit': boolean | null
  'exam.practice.check_each': boolean | null
  'exam.auto_advance': boolean
  'exam.format.last_used': string | null
  'reminder.enabled': boolean
  'reminder.windows': ReminderWindowSetting[]
  'notifications.categories': Record<string, boolean>
  'story.reader.theme': ReaderTheme
  'story.reader.line_height': ReaderLineHeight
  'story.reader.font_family': ReaderFontFamily
  'story.reader.inline_comments': boolean
  'story.reader.inline_translations': boolean
  'reader.surface': ReaderSurfaceMode
}

export const EXAM_AUDIO_RATES: readonly number[] = [0.75, 1, 1.25]

export type PreferenceKey = keyof PreferenceValues

function isPronunciationRules(value: unknown): value is PronunciationRule[] {
  return Array.isArray(value) && value.every(isPronunciationRule) && new Set(value).size === value.length
}

function isBooleanRecord(value: unknown): value is Record<string, boolean> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && Object.values(value).every((entry) => typeof entry === 'boolean')
}

function isChoice(value: unknown): value is boolean | null {
  return value === null || typeof value === 'boolean'
}

const DEFINITIONS: {
  [K in PreferenceKey]: {
    fallback: PreferenceValues[K]
    accepts: (value: unknown) => value is PreferenceValues[K]
    read?: (stored: unknown) => unknown
  }
} = {
  'appearance.theme': { fallback: 'system', accepts: (value): value is ThemeChoice => value === 'system' || value === 'light' || value === 'dark' },
  'appearance.app_theme': { fallback: DEFAULT_APP_THEME, accepts: isAppTheme },
  'appearance.text_size': { fallback: DEFAULT_TEXT_SIZE, accepts: isTextSize, read: readTextSize },
  'ui.locale': { fallback: DEFAULT_LOCALE, accepts: isAppLocale },
  'srs.repeat_order': { fallback: 'ascending', accepts: isRepeatOrder },
  'game.single.selection_mode': { fallback: DEFAULT_SINGLE_GAME_SELECTION, accepts: isSingleGameSelection },
  'game.autoplay.pause_ms': { fallback: DEFAULT_PAUSE_MS, accepts: isPauseMs },
  'game.autoplay.pause_between_cards_ms': { fallback: DEFAULT_PAUSE_BETWEEN_CARDS_MS, accepts: isPauseMs },
  'game.autoplay.repeat': { fallback: true, accepts: (value): value is boolean => typeof value === 'boolean' },
  'game.recall.timer_seconds': { fallback: DEFAULT_RECALL_TIMER_SECONDS, accepts: isRecallTimerSeconds, read: readRecallTimerSeconds },
  'game.fill.separators': { fallback: [...DEFAULT_FILL_SEPARATORS] as FillSeparator[], accepts: isFillSeparators },
  'game.fill.case_mode': { fallback: 'auto', accepts: isFillCaseMode },
  'game.fill.case_sensitive': { fallback: {}, accepts: isCaseSensitiveByLanguage },
  'game.fill.device_keyboard': { fallback: false, accepts: (value): value is boolean => typeof value === 'boolean' },
  'input.keyboard.mode': { fallback: DEFAULT_KEYBOARD_MODE, accepts: isKeyboardMode },
  'game.review.swipe_hint_seen': { fallback: false, accepts: (value): value is boolean => typeof value === 'boolean' },
  'game.speech_rate_hint_seen': { fallback: false, accepts: (value): value is boolean => typeof value === 'boolean' },
  'game.recall_hint_seen': { fallback: false, accepts: (value): value is boolean => typeof value === 'boolean' },
  'game.fill_right_hint_seen': { fallback: false, accepts: (value): value is boolean => typeof value === 'boolean' },
  'game.forget_hint_seen': { fallback: false, accepts: (value): value is boolean => typeof value === 'boolean' },
  'game.check_hint_seen': { fallback: false, accepts: (value): value is boolean => typeof value === 'boolean' },
  'game.card_font': { fallback: {}, accepts: isCardFontModifiers },
  'review.last_game': { fallback: DEFAULT_REVIEW_GAME, accepts: (value): value is ReviewGameKind => REVIEW_GAMES.some((game) => game === value) },
  'speech.auto_read': { fallback: true, accepts: (value): value is boolean => typeof value === 'boolean' },
  'speech.rate': { fallback: DEFAULT_SPEECH_RATE, accepts: isSpeechRate },
  'speech.skip_rules': { fallback: [...DEFAULT_PRONUNCIATION_RULES], accepts: isPronunciationRules },
  'speech.voices': { fallback: {}, accepts: isVoiceChoices },
  'deck.list.sort': { fallback: DEFAULT_DECK_SORT, accepts: isDeckSort },
  'card.duplicates.check': { fallback: true, accepts: (value): value is boolean => typeof value === 'boolean' },
  'card.duplicates.all_decks': { fallback: false, accepts: (value): value is boolean => typeof value === 'boolean' },
  'exam.audio_autoplay': { fallback: true, accepts: (value): value is boolean => typeof value === 'boolean' },
  'exam.audio_rate': { fallback: 1, accepts: (value): value is number => typeof value === 'number' && EXAM_AUDIO_RATES.includes(value) },
  'exam.start.mode': { fallback: null, accepts: (value): value is 'mock' | 'practice' | null => value === null || value === 'mock' || value === 'practice' },
  'exam.practice.timed': { fallback: null, accepts: isChoice },
  'exam.practice.auto_submit': { fallback: null, accepts: isChoice },
  'exam.practice.check_each': { fallback: null, accepts: isChoice },
  'exam.auto_advance': { fallback: false, accepts: (value): value is boolean => typeof value === 'boolean' },
  'exam.format.last_used': { fallback: null, accepts: (value): value is string | null => value === null || (typeof value === 'string' && value !== '') },
  'reminder.enabled': { fallback: true, accepts: (value): value is boolean => typeof value === 'boolean' },
  'reminder.windows': { fallback: DEFAULT_REMINDER_WINDOWS_SETTING.map((window) => ({ ...window })), accepts: isReminderWindowsSetting },
  'notifications.categories': { fallback: {}, accepts: isBooleanRecord },
  'story.reader.theme': { fallback: DEFAULT_READER_THEME, accepts: isReaderTheme },
  'story.reader.line_height': { fallback: DEFAULT_READER_LINE_HEIGHT, accepts: isReaderLineHeight },
  'story.reader.font_family': { fallback: DEFAULT_READER_FONT_FAMILY, accepts: isReaderFontFamily },
  'story.reader.inline_comments': { fallback: DEFAULT_READER_INLINE_COMMENTS, accepts: (value): value is boolean => typeof value === 'boolean' },
  'story.reader.inline_translations': { fallback: DEFAULT_READER_INLINE_TRANSLATIONS, accepts: (value): value is boolean => typeof value === 'boolean' },
  'reader.surface': { fallback: DEFAULT_READER_SURFACE, accepts: isReaderSurface },
}

export const PREFERENCE_KEYS = Object.keys(DEFINITIONS) as PreferenceKey[]

export function parsePreference<K extends PreferenceKey>(key: K, stored: string | null | undefined): PreferenceValues[K] {
  const definition = DEFINITIONS[key]
  if (stored === null || stored === undefined) return definition.fallback
  try {
    const parsed: unknown = JSON.parse(stored)
    const value = definition.read === undefined ? parsed : definition.read(parsed)
    return definition.accepts(value) ? value : definition.fallback
  } catch {
    return definition.fallback
  }
}

function readKeyboardMode(stored: ReadonlyMap<string, string>): KeyboardMode {
  const saved = stored.get('input.keyboard.mode')
  if (saved !== undefined && isKeyboardMode(parseStored(saved))) return parsePreference('input.keyboard.mode', saved)
  return parsePreference('game.fill.device_keyboard', stored.get('game.fill.device_keyboard')) ? 'system' : DEFAULT_KEYBOARD_MODE
}

function parseStored(stored: string): unknown {
  try {
    return JSON.parse(stored)
  } catch {
    return undefined
  }
}

export function preferenceValues(stored: ReadonlyMap<string, string>): PreferenceValues {
  return {
    'appearance.theme': parsePreference('appearance.theme', stored.get('appearance.theme')),
    'appearance.app_theme': parsePreference('appearance.app_theme', stored.get('appearance.app_theme')),
    'appearance.text_size': parsePreference('appearance.text_size', stored.get('appearance.text_size')),
    'ui.locale': parsePreference('ui.locale', stored.get('ui.locale')),
    'srs.repeat_order': parsePreference('srs.repeat_order', stored.get('srs.repeat_order')),
    'game.single.selection_mode': parsePreference('game.single.selection_mode', stored.get('game.single.selection_mode')),
    'game.autoplay.pause_ms': parsePreference('game.autoplay.pause_ms', stored.get('game.autoplay.pause_ms')),
    'game.autoplay.pause_between_cards_ms': parsePreference('game.autoplay.pause_between_cards_ms', stored.get('game.autoplay.pause_between_cards_ms')),
    'game.autoplay.repeat': parsePreference('game.autoplay.repeat', stored.get('game.autoplay.repeat')),
    'game.recall.timer_seconds': parsePreference('game.recall.timer_seconds', stored.get('game.recall.timer_seconds')),
    'game.fill.separators': parsePreference('game.fill.separators', stored.get('game.fill.separators')),
    'game.fill.case_mode': parsePreference('game.fill.case_mode', stored.get('game.fill.case_mode')),
    'game.fill.case_sensitive': parsePreference('game.fill.case_sensitive', stored.get('game.fill.case_sensitive')),
    'game.fill.device_keyboard': parsePreference('game.fill.device_keyboard', stored.get('game.fill.device_keyboard')),
    'input.keyboard.mode': readKeyboardMode(stored),
    'game.review.swipe_hint_seen': parsePreference('game.review.swipe_hint_seen', stored.get('game.review.swipe_hint_seen')),
    'game.speech_rate_hint_seen': parsePreference('game.speech_rate_hint_seen', stored.get('game.speech_rate_hint_seen')),
    'game.recall_hint_seen': parsePreference('game.recall_hint_seen', stored.get('game.recall_hint_seen')),
    'game.fill_right_hint_seen': parsePreference('game.fill_right_hint_seen', stored.get('game.fill_right_hint_seen')),
    'game.forget_hint_seen': parsePreference('game.forget_hint_seen', stored.get('game.forget_hint_seen')),
    'game.check_hint_seen': parsePreference('game.check_hint_seen', stored.get('game.check_hint_seen')),
    'game.card_font': parsePreference('game.card_font', stored.get('game.card_font')),
    'review.last_game': parsePreference('review.last_game', stored.get('review.last_game')),
    'speech.auto_read': parsePreference('speech.auto_read', stored.get('speech.auto_read')),
    'speech.rate': parsePreference('speech.rate', stored.get('speech.rate')),
    'speech.skip_rules': parsePreference('speech.skip_rules', stored.get('speech.skip_rules')),
    'speech.voices': parsePreference('speech.voices', stored.get('speech.voices')),
    'deck.list.sort': parsePreference('deck.list.sort', stored.get('deck.list.sort')),
    'card.duplicates.check': parsePreference('card.duplicates.check', stored.get('card.duplicates.check')),
    'card.duplicates.all_decks': parsePreference('card.duplicates.all_decks', stored.get('card.duplicates.all_decks')),
    'exam.audio_autoplay': parsePreference('exam.audio_autoplay', stored.get('exam.audio_autoplay')),
    'exam.audio_rate': parsePreference('exam.audio_rate', stored.get('exam.audio_rate')),
    'exam.start.mode': parsePreference('exam.start.mode', stored.get('exam.start.mode')),
    'exam.practice.timed': parsePreference('exam.practice.timed', stored.get('exam.practice.timed')),
    'exam.practice.auto_submit': parsePreference('exam.practice.auto_submit', stored.get('exam.practice.auto_submit')),
    'exam.practice.check_each': parsePreference('exam.practice.check_each', stored.get('exam.practice.check_each')),
    'exam.auto_advance': parsePreference('exam.auto_advance', stored.get('exam.auto_advance')),
    'exam.format.last_used': parsePreference('exam.format.last_used', stored.get('exam.format.last_used')),
    'reminder.enabled': parsePreference('reminder.enabled', stored.get('reminder.enabled')),
    'reminder.windows': parsePreference('reminder.windows', stored.get('reminder.windows')),
    'notifications.categories': parsePreference('notifications.categories', stored.get('notifications.categories')),
    'story.reader.theme': parsePreference('story.reader.theme', stored.get('story.reader.theme')),
    'story.reader.line_height': parsePreference('story.reader.line_height', stored.get('story.reader.line_height')),
    'story.reader.font_family': parsePreference('story.reader.font_family', stored.get('story.reader.font_family')),
    'story.reader.inline_comments': parsePreference('story.reader.inline_comments', stored.get('story.reader.inline_comments')),
    'story.reader.inline_translations': parsePreference('story.reader.inline_translations', stored.get('story.reader.inline_translations')),
    'reader.surface': parsePreference('reader.surface', stored.get('reader.surface')),
  }
}
