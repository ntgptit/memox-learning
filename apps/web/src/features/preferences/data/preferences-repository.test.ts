import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'
import { parsePreference } from '../domain/preferences'

import { readPreferences, savePreference } from './preferences-repository'

const OWNER = '00000000-0000-4000-8000-00000000000a'

describe('user preferences (local SQLite)', () => {
  let database: SqliteTestDatabase

  beforeEach(() => {
    database = new SqliteTestDatabase(localSchemaSql())
  })

  it('reads defaults when nothing is stored', async () => {
    expect(await readPreferences(database)).toEqual({
      'appearance.theme': 'system',
      'appearance.app_theme': 'studybloom-bloom',
      'appearance.text_size': 'md',
      'ui.locale': 'vi',
      'srs.repeat_order': 'ascending',
      'game.single.selection_mode': 'leitner',
      'game.autoplay.pause_ms': 2000,
      'game.autoplay.pause_between_cards_ms': 500,
      'game.autoplay.repeat': true,
      'game.recall.timer_seconds': 10,
      'game.fill.separators': [',', ';'],
      'game.fill.case_mode': 'auto',
      'game.fill.case_sensitive': {},
      'game.fill.device_keyboard': false,
      'input.keyboard.mode': 'auto',
      'game.review.swipe_hint_seen': false,
      'game.speech_rate_hint_seen': false,
      'game.recall_hint_seen': false,
      'game.fill_right_hint_seen': false,
      'game.forget_hint_seen': false,
      'game.check_hint_seen': false,
      'game.card_font': {},
      'review.last_game': 'recall',
      'speech.auto_read': true,
      'speech.rate': 1,
      'speech.skip_rules': ['round', 'curly', 'box', 'angle'],
      'speech.voices': {},
      'deck.list.sort': { key: 'name', direction: 'asc' },
      'card.duplicates.check': true,
      'card.duplicates.all_decks': false,
      'exam.audio_autoplay': true,
      'exam.audio_rate': 1,
      'exam.start.mode': null,
      'exam.practice.timed': null,
      'exam.practice.auto_submit': null,
      'exam.practice.check_each': null,
      'exam.auto_advance': false,
      'exam.format.last_used': null,
      'reminder.enabled': true,
      'reminder.windows': [{ start: '08:00', end: '21:00' }],
      'notifications.categories': {},
      'story.reader.theme': 'auto',
      'story.reader.line_height': 'normal',
      'story.reader.font_family': 'sans',
      'story.reader.inline_comments': true,
      'story.reader.inline_translations': true,
      'reader.surface': 'default',
    })
  })

  it('keeps the exam start choices unchosen until the person picks them, and drops a value that is not one of them', async () => {
    for (const key of ['exam.practice.timed', 'exam.practice.auto_submit', 'exam.practice.check_each'] as const) {
      expect(parsePreference(key, null)).toBeNull()
      expect(parsePreference(key, 'null')).toBeNull()
      expect(parsePreference(key, '"yes"')).toBeNull()
      expect(parsePreference(key, 'false')).toBe(false)
    }
    expect(parsePreference('exam.start.mode', '"practice"')).toBe('practice')
    expect(parsePreference('exam.start.mode', '"exam"')).toBeNull()
    expect(parsePreference('exam.auto_advance', '1')).toBe(false)
    await savePreference(database, OWNER, 'exam.practice.timed', true)
    expect((await readPreferences(database))['exam.practice.timed']).toBe(true)
  })

  it('stores the notification groups the person switched off, and ignores a value that is not a group → boolean map', async () => {
    expect(parsePreference('notifications.categories', null)).toEqual({})
    for (const stored of ['[]', '"class"', '{"class":"off"}', 'null', '{oops']) expect(parsePreference('notifications.categories', stored)).toEqual({})
    expect(parsePreference('notifications.categories', '{"class":false,"future":true}')).toEqual({ class: false, future: true })
    await savePreference(database, OWNER, 'notifications.categories', { class: false })
    expect((await readPreferences(database))['notifications.categories']).toEqual({ class: false })
  })

  it('reads input.keyboard.mode, and the old Fill switch when the new key was never saved (owner 2026-11-29)', async () => {
    expect((await readPreferences(database))['input.keyboard.mode']).toBe('auto')
    await savePreference(database, OWNER, 'game.fill.device_keyboard', false)
    expect((await readPreferences(database))['input.keyboard.mode']).toBe('auto')
    await savePreference(database, OWNER, 'game.fill.device_keyboard', true)
    expect((await readPreferences(database))['input.keyboard.mode']).toBe('system')
    for (const mode of ['auto', 'custom', 'system'] as const) {
      await savePreference(database, OWNER, 'input.keyboard.mode', mode)
      expect((await readPreferences(database))['input.keyboard.mode']).toBe(mode)
    }
    expect(parsePreference('input.keyboard.mode', '"floating"')).toBe('auto')
  })

  it('reads every supported interface language and falls back to Vietnamese for any other', () => {
    expect(parsePreference('ui.locale', '"ko"')).toBe('ko')
    expect(parsePreference('ui.locale', '"en"')).toBe('en')
    expect(parsePreference('ui.locale', '"fr"')).toBe('vi')
  })

  it('reads speech.auto_read as on unless the account saved a value (Q-A2, AC-F8)', async () => {
    expect(parsePreference('speech.auto_read', null)).toBe(true)
    expect(parsePreference('speech.auto_read', 'false')).toBe(false)
    expect(parsePreference('speech.auto_read', 'true')).toBe(true)
    expect(parsePreference('speech.auto_read', '"no"')).toBe(true)
    await savePreference(database, OWNER, 'speech.auto_read', false)
    expect((await readPreferences(database))['speech.auto_read']).toBe(false)
  })

  it('reads the extra large interface text of an older version as large, without touching the saved row', async () => {
    await savePreference(database, OWNER, 'appearance.text_size', 'xl' as never)
    expect((await readPreferences(database))['appearance.text_size']).toBe('lg')
    expect(parsePreference('appearance.text_size', '"huge"')).toBe('md')
    expect(await database.getAll<{ value: string }>("SELECT value FROM user_preferences WHERE key = 'appearance.text_size'")).toEqual([{ value: '"xl"' }])
  })

  it('converts saved game values to the APK settings (Q-B6): timer 0 → 10, never below 1, case mode auto kept for the language', async () => {
    expect(parsePreference('game.recall.timer_seconds', '0')).toBe(10)
    expect(parsePreference('game.recall.timer_seconds', '1')).toBe(1)
    expect(parsePreference('game.recall.timer_seconds', '45')).toBe(45)
    for (const stored of ['-1', '0.5', '"10"', 'null']) expect(parsePreference('game.recall.timer_seconds', stored)).toBe(10)
    await savePreference(database, OWNER, 'game.recall.timer_seconds', 0)
    expect((await readPreferences(database))['game.recall.timer_seconds']).toBe(10)
    expect(parsePreference('game.fill.case_mode', '"auto"')).toBe('auto')
    expect(parsePreference('game.fill.case_mode', '"sensitive"')).toBe('sensitive')
  })

  it('stores the case choice per language and the hint flags per account (Q-B6, QĐ1)', async () => {
    await savePreference(database, OWNER, 'game.fill.case_sensitive', { de: false, en: true })
    await savePreference(database, OWNER, 'game.review.swipe_hint_seen', true)
    await savePreference(database, OWNER, 'game.speech_rate_hint_seen', true)
    expect(await readPreferences(database)).toMatchObject({
      'game.fill.case_sensitive': { de: false, en: true },
      'game.review.swipe_hint_seen': true,
      'game.speech_rate_hint_seen': true,
    })
    expect(parsePreference('game.fill.case_sensitive', '{"de":"yes"}')).toEqual({})
    expect(parsePreference('game.review.swipe_hint_seen', '1')).toBe(false)
  })

  it('stores the Recall, Fill and "I forgot" hint flags per account, and reads a bad value as not seen (W-10)', async () => {
    const keys = ['game.recall_hint_seen', 'game.fill_right_hint_seen', 'game.forget_hint_seen', 'game.check_hint_seen'] as const
    expect(await readPreferences(database)).toMatchObject({ [keys[0]]: false, [keys[1]]: false, [keys[2]]: false, [keys[3]]: false })
    for (const key of keys) await savePreference(database, OWNER, key, true)
    expect(await readPreferences(database)).toMatchObject({ [keys[0]]: true, [keys[1]]: true, [keys[2]]: true, [keys[3]]: true })
    for (const key of keys) expect(parsePreference(key, '"yes"')).toBe(false)
  })

  it('stores the reminder setting for every device of the account, and reads a bad window as the default', async () => {
    await savePreference(database, OWNER, 'reminder.enabled', false)
    const windows = [{ start: '07:00', end: '08:00' }, { start: '22:00', end: '02:00' }]
    await savePreference(database, OWNER, 'reminder.windows', windows)
    expect(await readPreferences(database)).toMatchObject({ 'reminder.enabled': false, 'reminder.windows': windows })
    expect(await database.getAll('SELECT key, value FROM user_preferences WHERE key = ?', ['reminder.windows'])).toEqual([
      { key: 'reminder.windows', value: '[{"start":"07:00","end":"08:00"},{"start":"22:00","end":"02:00"}]' },
    ])
    const five = JSON.stringify(Array.from({ length: 5 }, () => ({ start: '07:00', end: '08:00' })))
    for (const stored of ['[]', five, '[{"start":"09:00","end":"09:00"}]', '[{"start":"25:00","end":"02:00"}]', '{"start":"08:00","end":"21:00"}']) {
      expect(parsePreference('reminder.windows', stored)).toEqual([{ start: '08:00', end: '21:00' }])
    }
    expect(parsePreference('reminder.enabled', '"yes"')).toBe(true)
  })

  it('ignores an auto play pause that is not in half seconds up to 10 seconds', async () => {
    await savePreference(database, OWNER, 'game.autoplay.pause_ms', 1250)
    await savePreference(database, OWNER, 'game.autoplay.pause_between_cards_ms', 3000)
    expect(await readPreferences(database)).toMatchObject({ 'game.autoplay.pause_ms': 2000, 'game.autoplay.pause_between_cards_ms': 3000 })
  })

  it('stores one row per key as JSON and updates it in place', async () => {
    await savePreference(database, OWNER, 'appearance.theme', 'dark')
    await savePreference(database, OWNER, 'appearance.theme', 'light')
    await savePreference(database, OWNER, 'srs.repeat_order', 'descending')
    expect(await database.getAll('SELECT key, value FROM user_preferences ORDER BY key')).toEqual([
      { key: 'appearance.theme', value: '"light"' },
      { key: 'srs.repeat_order', value: '"descending"' },
    ])
    expect(await readPreferences(database)).toMatchObject({ 'appearance.theme': 'light', 'srs.repeat_order': 'descending' })
  })

  it('uses the same row id on every device for the same owner and key', async () => {
    const other = new SqliteTestDatabase(localSchemaSql())
    await savePreference(database, OWNER, 'ui.locale', 'en')
    await savePreference(other, OWNER, 'ui.locale', 'vi')
    const [here] = await database.getAll<{ id: string }>('SELECT id FROM user_preferences')
    const [there] = await other.getAll<{ id: string }>('SELECT id FROM user_preferences')
    expect(here?.id).toBe(there?.id)
  })

  it('keeps an app theme a learner saved before Tím became the default (WP 23.1)', async () => {
    await savePreference(database, OWNER, 'appearance.app_theme', 'studybloom-ink')
    expect((await readPreferences(database))['appearance.app_theme']).toBe('studybloom-ink')
    await savePreference(database, OWNER, 'appearance.app_theme', 'studybloom-terracotta')
    expect((await readPreferences(database))['appearance.app_theme']).toBe('studybloom-terracotta')
  })

  it('falls back to the default for values it does not understand', () => {
    expect(parsePreference('appearance.theme', '"sepia"')).toBe('system')
    expect(parsePreference('appearance.app_theme', '"studybloom-terracotta"')).toBe('studybloom-terracotta')
    expect(parsePreference('appearance.app_theme', '"legacy-green"')).toBe('studybloom-bloom')
    expect(parsePreference('appearance.app_theme', '42')).toBe('studybloom-bloom')
    expect(parsePreference('ui.locale', 'not json')).toBe('vi')
    expect(parsePreference('srs.repeat_order', '"descending"')).toBe('descending')
    expect(parsePreference('game.card_font', '{"ko":"big"}')).toEqual({})
  })

  it('keeps the card font of each language in one row', async () => {
    await savePreference(database, OWNER, 'game.card_font', { en: 5 })
    await savePreference(database, OWNER, 'game.card_font', { en: 5, ko: -2 })
    expect((await readPreferences(database))['game.card_font']).toEqual({ en: 5, ko: -2 })
    expect(await database.getAll("SELECT key FROM user_preferences WHERE key = 'game.card_font'")).toHaveLength(1)
  })
})
