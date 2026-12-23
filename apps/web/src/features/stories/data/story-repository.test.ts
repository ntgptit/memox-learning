import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { START_POSITION } from '../domain/reading-position'

import { addToLibrary, readCatalogue, readLibraryStoryIds, readLocalParagraphs, readStory, readStoryFacets, removeFromLibrary, resetChapterProgress, savePosition } from './story-repository'

const USER = '00000000-0000-4000-8000-0000000000bb'

function insert(database: SqliteTestDatabase, table: string, row: Record<string, string | number | null>) {
  const columns = Object.keys(row)
  database.raw.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`).run(...Object.values(row))
}

function seedStory(database: SqliteTestDatabase, id: string, title: string, publishedAt: string) {
  insert(database, 'stories', {
    id, title, description: '', cover_asset_id: null, text_language_id: 5, level_tag_id: null,
    is_learnable: 0, is_completed: 0, first_published_at: publishedAt, updated_at: publishedAt,
  })
}

describe('stories (local SQLite)', () => {
  let database: SqliteTestDatabase

  beforeEach(() => {
    database = new SqliteTestDatabase(localSchemaSql())
    seedStory(database, 's1', 'Old', '2026-12-01T00:00:00.000Z')
    seedStory(database, 's2', 'New', '2026-12-05T00:00:00.000Z')
    insert(database, 'story_tags', { id: 's1:t1', story_id: 's1', tag_id: 't1' })
    insert(database, 'story_chapters', { id: 'c2', story_id: 's1', position: 2, title: 'Two', word_count: 3, first_published_at: null, updated_at: null })
    insert(database, 'story_chapters', { id: 'c1', story_id: 's1', position: 1, title: 'One', word_count: 5, first_published_at: null, updated_at: null })
    insert(database, 'story_paragraphs', { id: 'p2', chapter_id: 'c1', position: 2, kind: 'divider', body: null, asset_id: null, caption: null, updated_at: null })
    insert(database, 'story_paragraphs', { id: 'p1', chapter_id: 'c1', position: 1, kind: 'text', body: '{"text":"Hi"}', asset_id: null, caption: null, updated_at: null })
  })

  it('reads the catalogue newest first with chapter counts and tags', async () => {
    const catalogue = await readCatalogue(database)
    expect(catalogue.stories.map((story) => [story.id, story.chapterCount, story.tagIds, story.inLibrary])).toEqual([
      ['s2', 0, [], false],
      ['s1', 2, ['t1'], false],
    ])
    expect(catalogue.readingIds).toEqual([])
  })

  it('reads a story with its ordered chapters and the start position', async () => {
    const detail = await readStory(database, 's1')
    expect(detail?.chapters.map((chapter) => chapter.id)).toEqual(['c1', 'c2'])
    expect(detail?.position).toEqual(START_POSITION)
    expect(await readStory(database, 'missing')).toBeNull()
  })

  it('reads the paragraphs of a chapter in order with their marked words', async () => {
    insert(database, 'parts_of_speech', { id: '3', code: 'noun', abbreviation: 'n.' })
    insert(database, 'story_glossary_terms', {
      id: 't1', paragraph_id: 'p2', chapter_id: 'c1', start_offset: 0, char_count: 2, source: 'manual', card_id: null, meanings: '{"900":"mặt trời"}',
      transcription: null, part_of_speech_id: 3, lemma: null, updated_at: '2026-12-07T00:00:00.000Z',
    })
    const rows = await readLocalParagraphs(database, 'c1', 900)
    expect(rows.map((row) => row.id)).toEqual(['p1', 'p2'])
    expect(rows[0]?.terms).toEqual([])
    expect(rows[1]?.terms).toEqual([
      { id: 't1', paragraph_id: 'p2', start: 0, length: 2, source: 'manual', card_id: null, meaning: 'mặt trời', transcription: null, part_of_speech: 'n.', lemma: null },
    ])
  })

  it('reads the translation and the meanings of the reading language only (STY-73, STY-79, AC-ML03)', async () => {
    insert(database, 'story_paragraph_translations', { id: 'p1:900', paragraph_id: 'p1', language_id: 900, chapter_id: 'c1', body: 'a', updated_at: null })
    insert(database, 'story_paragraph_translations', { id: 'p1:901', paragraph_id: 'p1', language_id: 901, chapter_id: 'c1', body: 'b', updated_at: null })
    insert(database, 'story_paragraph_translations', { id: 'p2:900', paragraph_id: 'p2', language_id: 900, chapter_id: 'c1', body: 'c', updated_at: null })
    insert(database, 'story_glossary_terms', {
      id: 't1', paragraph_id: 'p1', chapter_id: 'c1', start_offset: 0, char_count: 2, source: 'manual', card_id: null, meanings: '{"900":"a"}',
      transcription: null, part_of_speech_id: null, lemma: null, updated_at: null,
    })
    const in901 = await readLocalParagraphs(database, 'c1', 901)
    expect(in901.map((row) => [row.id, row.translation, (row.terms as unknown[]).length])).toEqual([
      ['p1', 'b', 0],
      ['p2', null, 0],
    ])
    const in900 = await readLocalParagraphs(database, 'c1', 900)
    expect(in900.map((row) => row.translation)).toEqual(['a', 'c'])
    expect(in900[0]?.terms).toMatchObject([{ id: 't1', meaning: 'a' }])
    const none = await readLocalParagraphs(database, 'c1', null)
    expect(none.map((row) => [row.translation, (row.terms as unknown[]).length])).toEqual([
      [null, 0],
      [null, 0],
    ])
  })

  it('reads the story languages in their order (STY-71)', async () => {
    insert(database, 'languages', { id: '901', code: 'en', iso639_3: null, iso639_1: null, name: 'English', native_name: 'English', locale: null, sort_group: 0, importance: 0, text_direction: 'ltr', kind: 'natural' })
    insert(database, 'languages', { id: '900', code: 'vi', iso639_3: null, iso639_1: null, name: 'Vietnamese', native_name: 'Vietnamese', locale: null, sort_group: 0, importance: 0, text_direction: 'ltr', kind: 'natural' })
    insert(database, 'story_translation_languages', { id: 's1:901', story_id: 's1', language_id: 901, position: 2 })
    insert(database, 'story_translation_languages', { id: 's1:900', story_id: 's1', language_id: 900, position: 1 })
    expect((await readStory(database, 's1'))?.translationLanguages).toEqual([
      { id: 900, code: 'vi' },
      { id: 901, code: 'en' },
    ])
    expect((await readStory(database, 's2'))?.translationLanguages).toEqual([])
  })

  it('adds, removes and re-adds a story on one library row', async () => {
    await addToLibrary(database, USER, 's1', '2026-12-06T01:00:00.000Z')
    await addToLibrary(database, USER, 's1', '2026-12-06T02:00:00.000Z')
    expect(await readLibraryStoryIds(database)).toEqual(['s1'])
    await removeFromLibrary(database, 's1', '2026-12-06T03:00:00.000Z')
    expect(await readLibraryStoryIds(database)).toEqual([])
    await addToLibrary(database, USER, 's1', '2026-12-06T04:00:00.000Z')
    const rows = database.raw.prepare('SELECT added_at, deleted_at FROM user_story_library').all()
    expect(rows).toEqual([{ added_at: '2026-12-06T04:00:00.000Z', deleted_at: null }])
    expect((await readCatalogue(database)).stories.find((story) => story.id === 's1')?.inLibrary).toBe(true)
  })

  it('saves the position on one row and lists the story as being read', async () => {
    const first = { ...START_POSITION, chapterId: 'c1', paragraphId: 'p1', paragraphPosition: 1, readAt: '2026-12-06T01:00:00.000Z' }
    await savePosition(database, USER, 's1', first, '2026-12-06T01:00:00.000Z')
    const next = { chapterId: 'c1', paragraphId: 'p2', charOffset: 42, paragraphPosition: 2, ratio: 1, readChapterIds: ['c1'], readAt: '2026-12-06T02:00:00.000Z' }
    await savePosition(database, USER, 's1', next, '2026-12-06T02:00:00.000Z')
    const detail = await readStory(database, 's1')
    expect(detail?.position).toEqual(next)
    expect(database.raw.prepare('SELECT COUNT(*) AS n FROM user_story_progress').get()).toEqual({ n: 1 })
    expect((await readCatalogue(database)).readingIds).toEqual(['s1'])
  })

  it('keeps a place for each chapter: reading chapter 3 keeps where chapter 2 stopped (AC-ST24)', async () => {
    const two = { ...START_POSITION, chapterId: 'c2', paragraphId: 'p7', charOffset: 12, paragraphPosition: 7, ratio: 0.7, readAt: '2026-12-06T01:00:00.000Z' }
    await savePosition(database, USER, 's1', two, '2026-12-06T01:00:00.000Z')
    const three = { ...START_POSITION, chapterId: 'c3', paragraphId: 'p1', charOffset: 0, paragraphPosition: 1, ratio: 0.1, readAt: '2026-12-06T02:00:00.000Z' }
    await savePosition(database, USER, 's1', three, '2026-12-06T02:00:00.000Z')
    const moved = { ...two, paragraphId: 'p8', charOffset: 3, paragraphPosition: 8, ratio: 0.8, readAt: '2026-12-06T03:00:00.000Z' }
    await savePosition(database, USER, 's1', moved, '2026-12-06T03:00:00.000Z')
    const detail = await readStory(database, 's1')
    expect(detail?.position.chapterId).toBe('c2')
    expect(detail?.chapterPlaces).toEqual({
      c2: { paragraphId: 'p8', charOffset: 3, paragraphPosition: 8, ratio: 0.8, readAt: '2026-12-06T03:00:00.000Z' },
      c3: { paragraphId: 'p1', charOffset: 0, paragraphPosition: 1, ratio: 0.1, readAt: '2026-12-06T02:00:00.000Z' },
    })
    expect(database.raw.prepare('SELECT COUNT(*) AS n FROM user_chapter_progress').get()).toEqual({ n: 2 })
  })

  it('forgets the read mark and the place of one chapter and queues the reset (STY-20, AC-ST27)', async () => {
    const one = { ...START_POSITION, chapterId: 'c1', paragraphId: 'p1', paragraphPosition: 1, ratio: 1, readChapterIds: ['c1'], readAt: '2026-12-06T01:00:00.000Z' }
    await savePosition(database, USER, 's1', one, '2026-12-06T01:00:00.000Z')
    const two = { ...START_POSITION, chapterId: 'c2', paragraphId: 'p7', paragraphPosition: 7, ratio: 1, readChapterIds: ['c1', 'c2'], readAt: '2026-12-06T02:00:00.000Z' }
    await savePosition(database, USER, 's1', two, '2026-12-06T02:00:00.000Z')
    database.raw.prepare('DELETE FROM ps_crud').run()

    await resetChapterProgress(database, 's1', 'c1', '2026-12-06T03:00:00.000Z')

    const detail = await readStory(database, 's1')
    expect(detail?.position).toEqual({ ...two, readChapterIds: ['c2'] })
    expect(Object.keys(detail?.chapterPlaces ?? {})).toEqual(['c2'])
    const queued = (database.raw.prepare('SELECT data FROM ps_crud ORDER BY id').all() as { data: string }[]).map((row) => JSON.parse(row.data) as { type: string; op: string; data: unknown })
    expect(queued.filter((entry) => entry.type === 'story_chapter_resets')).toMatchObject([{ op: 'PUT', data: { chapter_id: 'c1', reset_at: '2026-12-06T03:00:00.000Z' } }])
  })

  it('resets the chapter the story stopped in to its start, in every local row (STY-17, STY-20)', async () => {
    const row = (id: string, readAt: string) => ({
      id, user_id: USER, story_id: 's1', chapter_id: 'c2', paragraph_id: 'p3', char_offset: 5, paragraph_position: 3, ratio: 1, read_at: readAt, created_at: readAt, updated_at: readAt,
    })
    for (const [id, readAt] of [['server', '2026-12-06T02:00:00.000Z'], ['local', '2026-12-06T01:00:00.000Z']] as const) {
      insert(database, 'user_chapter_progress', row(id, readAt))
      insert(database, 'user_story_progress', { ...row(id, readAt), read_chapter_ids: '["c1","c2"]' })
    }
    await resetChapterProgress(database, 's1', 'c2', '2026-12-06T03:00:00.000Z')
    const detail = await readStory(database, 's1')
    expect(detail?.position).toEqual({ ...START_POSITION, chapterId: 'c2', readChapterIds: ['c1'], readAt: '2026-12-06T03:00:00.000Z' })
    expect(detail?.chapterPlaces).toEqual({})
  })

  it('reads the newest place of a chapter when a device saved it twice before it synced (STY-17)', async () => {
    const place = (id: string, paragraph: string, readAt: string) => ({
      id, user_id: USER, story_id: 's1', chapter_id: 'c2', paragraph_id: paragraph, char_offset: 0, paragraph_position: 1, ratio: 0.5,
      read_at: readAt, created_at: readAt, updated_at: readAt,
    })
    insert(database, 'user_chapter_progress', place('server', 'p9', '2026-12-06T05:00:00.000Z'))
    insert(database, 'user_chapter_progress', place('local', 'p3', '2026-12-06T03:00:00.000Z'))
    expect((await readStory(database, 's1'))?.chapterPlaces.c2?.paragraphId).toBe('p9')
  })

  it('merges two rows of one story, from a device that saved before it synced (STY-17)', async () => {
    const row = (id: string, chapter: string, readIds: string[], readAt: string) => ({
      id, user_id: USER, story_id: 's1', chapter_id: chapter, paragraph_id: null, char_offset: 0, paragraph_position: null, ratio: 0.5,
      read_chapter_ids: JSON.stringify(readIds), read_at: readAt, created_at: readAt, updated_at: readAt,
    })
    insert(database, 'user_story_progress', row('server', 'c5', ['c4'], '2026-12-06T05:00:00.000Z'))
    insert(database, 'user_story_progress', row('local', 'c3', ['c1', 'c2'], '2026-12-06T03:00:00.000Z'))
    expect((await readStory(database, 's1'))?.position).toMatchObject({ chapterId: 'c5', readChapterIds: ['c4', 'c1', 'c2'] })
    await savePosition(database, USER, 's1', { ...START_POSITION, chapterId: 'c5', paragraphId: 'p9', readChapterIds: ['c4', 'c1', 'c2'], readAt: '2026-12-06T06:00:00.000Z' })
    const rows = database.raw.prepare('SELECT id, paragraph_id FROM user_story_progress ORDER BY id').all()
    expect(rows).toEqual([{ id: 'local', paragraph_id: null }, { id: 'server', paragraph_id: 'p9' }])
  })

  it('reads the languages and tags the stories use, levels apart from genres', async () => {
    insert(database, 'languages', { id: '5', code: 'en', iso639_3: 'eng', iso639_1: 'en', name: 'English', native_name: 'English', locale: 'en', sort_group: 0, importance: 0, text_direction: 'ltr', kind: 'natural' })
    insert(database, 'languages', { id: '6', code: 'ko', iso639_3: 'kor', iso639_1: 'ko', name: 'Korean', native_name: 'Korean', locale: 'ko', sort_group: 0, importance: 0, text_direction: 'ltr', kind: 'natural' })
    insert(database, 'content_tags', { id: 't1', kind: 'topic', slug: 'love', name: 'Love', sort_order: 1 })
    insert(database, 'content_tags', { id: 't2', kind: 'level', slug: 'a1', name: 'A1', sort_order: 1 })
    insert(database, 'content_tags', { id: 't3', kind: 'topic', slug: 'war', name: 'War', sort_order: 2 })
    database.raw.prepare("UPDATE stories SET level_tag_id = 't2' WHERE id = 's2'").run()
    insert(database, 'story_translation_languages', { id: 's2:6', story_id: 's2', language_id: 6, position: 1 })
    expect(await readStoryFacets(database)).toEqual({
      languages: [{ id: 5, code: 'en', name: 'English' }],
      allLanguages: [{ id: 5, code: 'en', name: 'English' }, { id: 6, code: 'ko', name: 'Korean' }],
      levels: [{ id: 't2', kind: 'level', name: 'A1' }],
      tags: [{ id: 't1', kind: 'topic', name: 'Love' }],
    })
  })
})
