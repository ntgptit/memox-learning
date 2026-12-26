/// <reference types="node" />
import { globSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { appSchema } from './schema'

const root = new URL('../../../../../', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, root), 'utf8')

function publicationTables(): string[] {
  const files = globSync('supabase/migrations/*.sql', { cwd: fileURLToPath(root) }).sort()
  const statements = files
    .map((file) => read(file))
    .flatMap((sql) => [...sql.matchAll(/(?:create publication powersync for table|alter publication powersync add table)([^;]+);/gi)].map((match) => match[1] ?? ''))
  return statements.flatMap((sql) => [...sql.matchAll(/public\.(\w+)/g)].map((match) => match[1] ?? '')).sort()
}

function syncRuleTables(): string[] {
  const yaml = read('powersync/sync-config.yaml')
  return [...new Set([...yaml.matchAll(/^\s*- SELECT .*? FROM (\w+)/gm)].map((match) => match[1] ?? ''))].sort()
}

function syncedColumns(): Map<string, Set<string>> {
  const yaml = read('powersync/sync-config.yaml')
  const byTable = new Map<string, Set<string>>()
  for (const match of yaml.matchAll(/^\s*- SELECT (.*?) FROM (\w+)/gm)) {
    const columns = (match[1] ?? '').split(/,(?![^(]*\))/).map((column) => /\sAS\s+(\w+)\s*$/i.exec(column)?.[1] ?? column.trim().split('.').pop() ?? '')
    const table = match[2] ?? ''
    byTable.set(table, new Set([...(byTable.get(table) ?? []), ...columns]))
  }
  return byTable
}

function streamQueries(stream: string): string[] {
  const lines = read('powersync/sync-config.yaml').split(/\r?\n/)
  const start = lines.findIndex((line) => line === `  ${stream}:`)
  if (start === -1) return []
  const length = lines.slice(start + 1).findIndex((line) => /^ {2}\S/.test(line))
  const block = lines.slice(start + 1, length === -1 ? undefined : start + 1 + length)
  return block.filter((line) => /^\s*- SELECT /.test(line)).map((line) => line.trim())
}

describe('synced table lists stay aligned', () => {
  const clientTables = appSchema.tables.filter((table) => !table.insertOnly).map((table) => table.name).sort()

  it('client schema = Postgres publication', () => {
    expect(clientTables).toEqual(publicationTables())
  })

  it('client schema = sync rules', () => {
    expect(clientTables).toEqual(syncRuleTables())
  })

  it('every client column is selected by the sync config, and the config selects nothing the client lacks', () => {
    const synced = syncedColumns()
    const mismatches = appSchema.tables
      .filter((table) => !table.insertOnly)
      .flatMap((table) => {
        const selected = synced.get(table.name) ?? new Set<string>()
        const clientColumns = table.columns.map((column) => column.name)
        const missing = clientColumns.filter((column) => !selected.has(column))
        const extra = [...selected].filter((column) => column !== 'id' && !clientColumns.includes(column))
        return missing.length + extra.length > 0 ? [`${table.name}: not synced [${missing}], not in client [${extra}]`] : []
      })
    expect(mismatches).toEqual([])
  })

  it('has exactly five upload-only tables: the device log, the inbox marks, the support chat marks, the review reminder receipts and the chapter resets', () => {
    expect(appSchema.tables.filter((table) => table.insertOnly).map((table) => table.name)).toEqual(['client_logs', 'notification_marks', 'support_marks', 'srs_reminder_receipts_queue', 'story_chapter_resets'])
  })

  it('covers the 21 learner tables, the 21 exam and curated tables (docs/architecture/offline-sync.md), the 2 inbox tables, the 2 support chat tables, the 13 story tables and the 13 ebook tables, never deleted_rows', () => {
    expect(clientTables).toHaveLength(72)
    expect(clientTables).not.toContain('deleted_rows')
  })

  it('never selects the agent-side columns of the support chat (who answered, why a message was hidden)', () => {
    const columns = syncedColumns().get('support_messages') ?? new Set<string>()
    expect(columns.has('sender_id')).toBe(false)
    expect(columns.has('hidden_reason')).toBe(false)
    expect(appSchema.tables.find((table) => table.name === 'support_messages')?.columns.map((column) => column.name)).not.toContain('sender_id')
  })

  it('keeps trial attempts off the device: every user_exams query on an attempt, its answers or its result filters trial = false', () => {
    const attemptTables = ['exam_attempts', 'exam_attempt_answers', 'exam_results']
    const queries = streamQueries('user_exams').filter((query) => attemptTables.some((table) => new RegExp(` FROM ${table}\\b`).test(query)))
    expect(queries.map((query) => / FROM (\w+)/.exec(query)?.[1])).toEqual(attemptTables)
    const unfiltered = queries.filter((query) => !/ WHERE .*\btrial = false\b/.test(query)).map((query) => / FROM (\w+)/.exec(query)?.[1])
    expect(unfiltered).toEqual([])
  })

  it('keeps the answers and results on a device while the trial column is not there: their filters also accept a NULL flag', () => {
    const childTables = ['exam_attempt_answers', 'exam_results']
    const queries = streamQueries('user_exams').filter((query) => childTables.some((table) => new RegExp(` FROM ${table}\\b`).test(query)))
    expect(queries).toHaveLength(childTables.length)
    for (const query of queries) expect(query).toMatch(/ AND \(trial IS NULL OR trial = false\)$/)
  })

  it('never syncs the question bank, drafts or admin tables', () => {
    const published = publicationTables()
    const synced = syncRuleTables()
    for (const table of ['questions', 'question_options', 'question_groups', 'question_answer_keys', 'exam_items', 'exam_blueprints', 'admin_audit_logs', 'app_settings', 'user_roles', 'ebook_chapter_drafts']) {
      expect(clientTables).not.toContain(table)
      expect(published).not.toContain(table)
      expect(synced).not.toContain(table)
    }
  })

  it('enforces ebook parent visibility, access_mode, translation language visibility, and no chapter document_json in catalogue', () => {
    const catalogueQueries = streamQueries('global_ebook_catalogue')
    expect(catalogueQueries.map((query) => / FROM (\w+)/.exec(query)?.[1])).toEqual([
      'ebook_series',
      'ebooks',
      'ebook_translation_languages',
      'ebook_deck_links',
      'ebook_chapters',
    ])
    for (const query of catalogueQueries.filter((entry) => !/ FROM (ebook_series|ebook_deck_links)\b/.test(entry))) {
      expect(query).toMatch(/\bis_visible = true\b/)
      expect(query).toMatch(/\baccess_mode = 'public_authenticated'/)
    }
    const deckLinkQuery = catalogueQueries.find((query) => / FROM ebook_deck_links\b/.test(query))
    expect(deckLinkQuery).toMatch(/FROM ebook_deck_links WHERE is_visible = true$/)
    expect(deckLinkQuery).not.toMatch(/FROM ebook_translation_languages/)
    expect(syncedColumns().get('ebook_chapters')?.has('document_json')).toBe(false)

    const contentQueries = streamQueries('ebook_content')
    expect(contentQueries.map((query) => / FROM (\w+)/.exec(query)?.[1])).toEqual([
      'ebook_chapter_revisions',
      'ebook_chapter_translation_revisions',
      'ebook_sheet_profiles',
      'ebook_audio_tracks',
    ])
    for (const query of contentQueries) {
      expect(query).toContain("subscription.parameter('ebook_id')")
      expect(query).toMatch(/\bis_visible = true\b/)
      expect(query).toMatch(/\baccess_mode = 'public_authenticated'/)
    }
    const translationQuery = contentQueries.find((query) => / FROM ebook_chapter_translation_revisions\b/.test(query))
    expect(translationQuery).toMatch(/FROM ebook_translation_languages WHERE .*is_visible = true/)
    expect(syncedColumns().get('ebook_chapter_revisions')?.has('published_by')).toBe(false)
    expect(syncedColumns().get('ebook_chapter_revisions')?.has('idempotency_key')).toBe(false)
    expect(syncedColumns().get('ebook_audio_tracks')?.has('updated_by')).toBe(false)

    const userQueries = streamQueries('user_ebooks')
    expect(userQueries.map((query) => / FROM (\w+)/.exec(query)?.[1])).toEqual([
      'user_ebook_library',
      'user_ebook_book_progress',
      'user_ebook_chapter_progress',
      'user_ebook_answers',
    ])
    for (const query of userQueries) {
      expect(query).toMatch(/ WHERE user_id = auth\.user_id\(\)$/)
    }
  })

  it('syncs a story per language: story_reading filters by story and language, and the catalogue lists only published languages', () => {
    const readingQueries = streamQueries('story_reading')
    expect(readingQueries.map((query) => / FROM (\w+)/.exec(query)?.[1])).toEqual(['story_chapter_editions', 'story_glossary_terms'])
    for (const query of readingQueries) {
      expect(query).toContain("subscription.parameter('story_id')")
      expect(query).toContain("language_id = subscription.parameter('language_id')")
    }
    expect(readingQueries[1]).toMatch(/\bis_visible = true\b/)
    const languageQuery = streamQueries('global_story_catalogue').find((query) => / FROM story_translation_languages\b/.test(query))
    expect(languageQuery).toMatch(/ WHERE status = 'published' AND /)
    expect(readingQueries[0]).toMatch(/ AND published_hash IS NOT NULL$/)
    const editionColumns = syncedColumns().get('story_chapter_editions')
    expect(editionColumns?.has('published_hash')).toBe(true)
    for (const column of ['content_hash', 'byte_size', 'document']) expect(editionColumns?.has(column)).toBe(false)
  })
})
