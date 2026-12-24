import type { EbookChapterDocument } from '@memox/ebook-templates/schema'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { savePreference } from '@/features/preferences'
import { clearReadCache } from '@/shared/hooks/use-live-read'
import { resetReaderThemeMemory } from '@/shared/hooks/use-reader-theme'
import { resetToasts, useToasts } from '@/shared/hooks/use-toast'

import { localSchemaSql } from '../../../../tests/local-schema'
import { renderWithRouter } from '../../../../tests/router'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import type { AudioElementLike } from '../hooks/use-ebook-audio'

import { Route as EbookChapterRoute } from '@/routes/_app/ebooks/$ebookId/chapters/$chapterId'

import { EbookReaderScreen } from './ebook-reader-screen'

let testDb: SqliteTestDatabase | null = null
const streamFetch = vi.fn(() => Promise.resolve())

vi.mock('@/infrastructure/powersync/use-local-database', () => ({
  useLocalDatabase: () => testDb,
}))

vi.mock('@/infrastructure/supabase/client', () => ({
  getSupabaseClient: () => null,
}))

vi.mock('@/infrastructure/powersync/sync-streams', () => ({
  useSyncStreams: () => ({
    fetch: streamFetch,
    evict: vi.fn(() => Promise.resolve()),
  }),
}))

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    state: { status: 'signedIn', session: { user: { id: 'user-1' } } },
  }),
}))

const READER_TEST_DOC: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'korean-general/book-1',
  direction: 'ltr',
  pages: [
    {
      pageId: 'p1',
      pageOrder: 1,
      pageLabel: '32',
      pageKind: 'vocab-page',
      blocks: [
        {
          blockId: 'blk-vocab',
          kind: 'vocab-grid',
          payload: {
            columns: 2,
            entries: [
              {
                vocabId: 'v-kr',
                term: '한국',
                romanization: 'hanguk',
                srsEligible: true,
                audioCue: { cueId: 'cue-pending', trackKey: 'track-01', startMs: 0, endMs: 1200 },
              },
            ],
          },
        },
        {
          blockId: 'blk-listening',
          kind: 'exercise-choice',
          exerciseVersion: 1,
          payload: {
            prompt: 'Listen and choose',
            audioCue: { cueId: 'cue-ex-1', trackKey: 'track-01', startMs: 0, endMs: 2000 },
            items: [
              {
                itemId: 'item-l1',
                prompt: 'Question 1',
                options: [
                  { optionId: 'opt-a', label: 'A' },
                  { optionId: 'opt-b', label: 'B' },
                ],
                correctOptionIds: ['opt-a'],
              },
            ],
          },
        },
        {
          blockId: 'blk-reading',
          kind: 'exercise-choice',
          exerciseVersion: 1,
          payload: {
            prompt: 'Choose correct answer',
            items: [
              {
                itemId: 'item-r1',
                prompt: 'Capital of Korea?',
                options: [
                  { optionId: 'opt-seoul', label: '서울' },
                  { optionId: 'opt-busan', label: '부산' },
                ],
                correctOptionIds: ['opt-seoul'],
              },
            ],
          },
        },
      ],
    },
  ],
}

async function volumeKitDrawn() {
  await waitFor(() => expect(document.querySelector('[data-book]')).not.toBeNull())
}

function ToastProbe() {
  const toasts = useToasts()
  return (
    <div data-testid="toast-probe">
      {toasts.map((item) => (
        <span key={item.id} data-toast-type={item.type}>
          {item.title}
        </span>
      ))}
    </div>
  )
}

function createReaderDb(): SqliteTestDatabase {
  const db = new SqliteTestDatabase(localSchemaSql())
  db.raw.exec(`
    INSERT INTO languages (id, code, name, native_name, text_direction) VALUES
      ('2', 'vi', 'Vietnamese', 'Tiếng Việt', 'ltr'),
      ('5', 'ko', 'Korean', '한국어', 'ltr');
    INSERT INTO ebook_series (id, slug, title, description, language_id, sort_order, updated_at) VALUES
      ('s1', 'korean-general', 'Tiếng Hàn tổng hợp', 'Giáo trình', 5, 1, '2026-12-10T00:00:00.000Z');
    INSERT INTO ebooks (id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, access_mode, published_at, updated_at) VALUES
      ('eb-1', 's1', 'book-1', 'Sơ cấp 1', 'Sơ cấp 1', 'korean-general/book-1', 'crafted_page', 5, 'public_authenticated', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
    INSERT INTO ebook_translation_languages (id, ebook_id, language_id, position, updated_at) VALUES
      ('eb-1:2', 'eb-1', 2, 1, '2026-12-10T00:00:00.000Z');
    INSERT INTO ebook_chapters (id, ebook_id, chapter_number, title, page_label_range, published_revision_id, published_at, updated_at) VALUES
      ('ch-1', 'eb-1', 1, 'Bài 1: Giới thiệu', '31–50', 'rev-1', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
    INSERT INTO ebook_audio_tracks (id, ebook_id, chapter_id, track_key, label, media_asset_id, duration_ms, status, updated_at) VALUES
      ('tr-1', 'eb-1', 'ch-1', 'track-01', 'Track 01', NULL, NULL, 'pending', '2026-12-10T00:00:00.000Z');
  `)
  db.raw
    .prepare(
      `INSERT INTO ebook_chapter_revisions (id, chapter_id, ebook_id, revision_number, template_key, schema_version, document_json, media_asset_ids, content_hash, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run('rev-1', 'ch-1', 'eb-1', 1, 'korean-general/book-1', 1, JSON.stringify(READER_TEST_DOC), '[]', 'hash-1', '2026-12-10T00:00:00.000Z')
  db.raw
    .prepare(
      `INSERT INTO ebook_chapter_translation_revisions (id, revision_id, chapter_id, ebook_id, language_id, translations_json, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run('trv-1', 'rev-1', 'ch-1', 'eb-1', 2, JSON.stringify({ 'vocab:v-kr': 'Hàn Quốc' }), '2026-12-10T00:00:00.000Z')

  return Object.assign(db, {
    onChangeWithCallback: () => () => undefined,
  })
}

afterEach(() => {
  testDb = null
  streamFetch.mockClear()
  clearReadCache()
  resetToasts()
  window.localStorage.clear()
  resetReaderThemeMemory()
})

describe('EbookReaderScreen (SCR-C-EBOOK-READER)', () => {
  it('toasts pending audio without calling play(), grades unattached listening as unavailable_media, saves deterministic answers, and tombstones after the inline two-step reset', async () => {
    const db = createReaderDb()
    testDb = db
    const playSpy = vi.fn(() => Promise.resolve())
    const fakeAudio: AudioElementLike = {
      src: '',
      currentTime: 0,
      play: playSpy,
      pause: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }

    await renderWithRouter(
      <>
        <EbookReaderScreen ebookId="eb-1" chapterId="ch-1" createAudio={() => fakeAudio} fetchUrls={async () => ({})} />
        <ToastProbe />
      </>,
      '/ebooks/eb-1/chapters/ch-1',
    )

    expect(await screen.findByRole('heading', { level: 1, name: 'Bài 1: Giới thiệu' })).toBeInTheDocument()
    expect(streamFetch).not.toHaveBeenCalled()
    expect(await screen.findByText('Đã tải ngoại tuyến')).toBeInTheDocument()

    await volumeKitDrawn()
    const listenButtons = screen.getAllByRole('button', { name: /Nghe/ })
    await userEvent.click(listenButtons[0] as HTMLElement)
    expect(playSpy).not.toHaveBeenCalled()
    expect(within(screen.getByTestId('toast-probe')).getByText('Âm thanh phần này đang được bổ sung.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'B' }))
    const checkButtons = screen.getAllByRole('button', { name: 'Kiểm tra' })
    await userEvent.click(checkButtons[0] as HTMLElement)
    expect(await screen.findByText('Thiếu media ngoại tuyến')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: '서울' }))
    await waitFor(async () => {
      const saved = await db.getOptional<{ id: string; deleted_at: string | null }>(
        'SELECT id, deleted_at FROM user_ebook_answers WHERE id = ?',
        ['user-1:ch-1:blk-reading:item-r1:1'],
      )
      expect(saved?.id).toBe('user-1:ch-1:blk-reading:item-r1:1')
      expect(saved?.deleted_at).toBeNull()
    })

    const resetButtons = screen.getAllByRole('button', { name: 'Làm lại' })
    await userEvent.click(resetButtons[resetButtons.length - 1] as HTMLElement)
    expect(await screen.findByText('Đặt lại 1 câu đã làm?')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Đặt lại' }))

    await waitFor(async () => {
      const row = await db.getOptional<{ deleted_at: string | null }>(
        'SELECT deleted_at FROM user_ebook_answers WHERE id = ?',
        ['user-1:ch-1:blk-reading:item-r1:1'],
      )
      expect(row?.deleted_at).not.toBeNull()
    })
  })

  it('names the chapter in the explanation language', async () => {
    const db = createReaderDb()
    db.raw.exec(`UPDATE ebook_chapters SET title_translations = '{"vi":"Thì"}' WHERE id = 'ch-1'`)
    testDb = db
    await renderWithRouter(<EbookReaderScreen ebookId="eb-1" chapterId="ch-1" fetchUrls={async () => ({})} />, '/ebooks/eb-1/chapters/ch-1')
    expect(await screen.findByRole('heading', { level: 1, name: 'Thì' })).toHaveAttribute('lang', 'vi')
  })

  it('does not leak ch-1 reading progress into ch-2 when switching chapters while mounted', async () => {
    const db = createReaderDb()
    const ch2Doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      direction: 'ltr',
      pages: [
        {
          pageId: 'ch2-p1',
          pageOrder: 1,
          pageLabel: '51',
          pageKind: 'chapter-opener',
          blocks: [
            { blockId: 'ch2-b1', kind: 'section-heading', payload: { title: 'Ch 2 Start', level: 1 } },
            { blockId: 'ch2-b2', kind: 'divider', payload: { style: 'solid' } },
          ],
        },
      ],
    }
    db.raw.exec(`
      INSERT INTO ebook_chapters (id, ebook_id, chapter_number, title, page_label_range, published_revision_id, published_at, updated_at) VALUES
        ('ch-2', 'eb-1', 2, 'Bài 2: Trường học', '51–70', 'rev-2', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
      INSERT INTO user_ebook_chapter_progress (id, user_id, ebook_id, chapter_id, revision_id, page_id, block_id, char_offset, block_position, completion_pct, read_at, created_at, updated_at) VALUES
        ('user-1:ch-1', 'user-1', 'eb-1', 'ch-1', 'rev-1', 'p1', 'blk-reading', 0, 2, 100, '2026-12-10T01:00:00.000Z', '2026-12-10T01:00:00.000Z', '2026-12-10T01:00:00.000Z');
    `)
    db.raw
      .prepare(
        `INSERT INTO ebook_chapter_revisions (id, chapter_id, ebook_id, revision_number, template_key, schema_version, document_json, media_asset_ids, content_hash, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('rev-2', 'ch-2', 'eb-1', 1, 'korean-general/book-1', 1, JSON.stringify(ch2Doc), '[]', 'hash-2', '2026-12-10T00:00:00.000Z')
    testDb = db

    function SwitchableReader() {
      const [chapterId, setChapterId] = useState('ch-1')
      return (
        <>
          <button type="button" onClick={() => setChapterId('ch-2')}>
            Switch chapter
          </button>
          <EbookReaderScreen ebookId="eb-1" chapterId={chapterId} fetchUrls={async () => ({})} />
        </>
      )
    }

    await renderWithRouter(<SwitchableReader />, '/ebooks/eb-1/chapters/ch-1')
    expect(await screen.findByRole('heading', { level: 1, name: 'Bài 1: Giới thiệu' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Switch chapter' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Bài 2: Trường học' })).toBeInTheDocument()

    await waitFor(async () => {
      const ch2Progress = await db.getOptional<{
        revision_id: string | null
        page_id: string | null
        block_id: string | null
        completion_pct: number | null
      }>('SELECT revision_id, page_id, block_id, completion_pct FROM user_ebook_chapter_progress WHERE chapter_id = ?', ['ch-2'])
      expect(ch2Progress).toEqual({
        revision_id: 'rev-2',
        page_id: 'ch2-p1',
        block_id: 'ch2-b1',
        completion_pct: 50,
      })
    })
  })
  it('shows a translation passage from its source language while the learner reads with another language', async () => {
    const db = createReaderDb()
    const sourceKey = 'translationSource:ch3-write:ch3-w1'
    const ch3Doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-1',
      direction: 'ltr',
      pages: [
        {
          pageId: 'ch3-p1',
          pageOrder: 1,
          pageLabel: '71',
          pageKind: 'writing',
          blocks: [
            {
              blockId: 'ch3-write',
              kind: 'exercise-write',
              exerciseVersion: 1,
              payload: { surface: 'translation', items: [{ itemId: 'ch3-w1', translationSource: { languageCode: 'vi' } }] },
            },
          ],
        },
      ],
    }
    db.raw.exec(`
      INSERT INTO languages (id, code, name, native_name, text_direction) VALUES ('3', 'en', 'English', 'English', 'ltr');
      INSERT INTO ebook_translation_languages (id, ebook_id, language_id, position, updated_at) VALUES
        ('eb-1:3', 'eb-1', 3, 0, '2026-12-10T00:00:00.000Z');
      INSERT INTO ebook_chapters (id, ebook_id, chapter_number, title, page_label_range, published_revision_id, published_at, updated_at) VALUES
        ('ch-3', 'eb-1', 3, 'Bài 3: Bài dịch', '71–90', 'rev-3', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
    `)
    db.raw
      .prepare(
        `INSERT INTO ebook_chapter_revisions (id, chapter_id, ebook_id, revision_number, template_key, schema_version, document_json, media_asset_ids, content_hash, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('rev-3', 'ch-3', 'eb-1', 1, 'korean-general/book-1', 1, JSON.stringify(ch3Doc), '[]', 'hash-3', '2026-12-10T00:00:00.000Z')
    const insertTranslation = db.raw.prepare(
      `INSERT INTO ebook_chapter_translation_revisions (id, revision_id, chapter_id, ebook_id, language_id, translations_json, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    insertTranslation.run('trv-3-vi', 'rev-3', 'ch-3', 'eb-1', 2, JSON.stringify({ [sourceKey]: 'Tôi là sinh viên năm nhất.' }), '2026-12-10T00:00:00.000Z')
    insertTranslation.run('trv-3-en', 'rev-3', 'ch-3', 'eb-1', 3, JSON.stringify({ [sourceKey]: 'I am a first-year student.' }), '2026-12-10T00:00:00.000Z')
    testDb = db

    await renderWithRouter(<EbookReaderScreen ebookId="eb-1" chapterId="ch-3" fetchUrls={async () => ({})} />, '/ebooks/eb-1/chapters/ch-3')

    expect(await screen.findByText('Tôi là sinh viên năm nhất.')).toBeInTheDocument()
    const passage = document.querySelector('[data-translation-source]')
    expect(passage?.getAttribute('data-translation-source')).toBe('ready')
    expect(passage?.getAttribute('lang')).toBe('vi')
    expect(screen.queryByText('I am a first-year student.')).toBeNull()
  })

  it('returns to the saved block after the book kit replaces the first drawing', async () => {
    const db = createReaderDb()
    testDb = db
    db.raw.exec(`
      UPDATE ebooks SET template_key = 'korean-general/book-2' WHERE id = 'eb-1';
      UPDATE ebook_chapter_revisions SET template_key = 'korean-general/book-2',
        document_json = replace(document_json, 'korean-general/book-1', 'korean-general/book-2') WHERE id = 'rev-1';
      INSERT INTO user_ebook_chapter_progress (id, user_id, ebook_id, chapter_id, revision_id, page_id, block_id, char_offset, block_position, completion_pct, read_at, updated_at) VALUES
        ('user-1:ch-1', 'user-1', 'eb-1', 'ch-1', 'rev-1', 'p1', 'blk-reading', 0, 2, 100, '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z');
    `)
    const drawnWithKit: boolean[] = []
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {
      drawnWithKit.push(document.querySelector('[data-book]') !== null)
    })
    try {
      await renderWithRouter(<EbookReaderScreen ebookId="eb-1" chapterId="ch-1" fetchUrls={async () => ({})} />, '/ebooks/eb-1/chapters/ch-1')
      await volumeKitDrawn()
      await waitFor(() => expect(drawnWithKit.at(-1)).toBe(true))
    } finally {
      scrollTo.mockRestore()
    }
  })

  it('marks the chapter reader route immersive and auto-hides the mobile bar on scroll down', async () => {
    expect(EbookChapterRoute.options.staticData).toEqual({ nav: 'ebooks', immersive: true })
    testDb = createReaderDb()
    Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true })

    const { container } = await renderWithRouter(<EbookReaderScreen ebookId="eb-1" chapterId="ch-1" fetchUrls={async () => ({})} />, '/ebooks/eb-1/chapters/ch-1')
    await screen.findByText('한국')
    assertScreenContracts(container, { allowMultiplePrimaryIn: '[data-ebook-page]' })

    const bar = document.querySelector('[data-part="rbar"]')
    expect(bar).not.toBeNull()
    expect(bar?.getAttribute('data-mobile-hidden')).toBeNull()

    Object.defineProperty(window, 'scrollY', { value: 180, writable: true, configurable: true })
    fireEvent.scroll(window)
    expect(bar?.getAttribute('data-mobile-hidden')).toBe('true')

    Object.defineProperty(window, 'scrollY', { value: 120, writable: true, configurable: true })
    fireEvent.scroll(window)
    expect(bar?.getAttribute('data-mobile-hidden')).toBeNull()
  })

  it('opens on the palette chosen in the story reader and saves a new one for both (ACT-C-EBOOK-READER-APPEARANCE, ST-C-EBOOK-READER-THEME)', async () => {
    const db = createReaderDb()
    testDb = db
    await savePreference(db, 'user-1', 'story.reader.theme', 'night')
    const saved = () => db.getAll<{ key: string; value: string }>("SELECT key, value FROM user_preferences WHERE key IN ('story.reader.theme', 'reader.surface') ORDER BY key")

    await renderWithRouter(<EbookReaderScreen ebookId="eb-1" chapterId="ch-1" fetchUrls={async () => ({})} />, '/ebooks/eb-1/chapters/ch-1')
    await screen.findByText('한국')
    const reader = document.querySelector('[data-slot="ebook-reader"]')
    await waitFor(() => expect(reader).toHaveAttribute('data-reader-theme', 'night'))
    expect(reader).toHaveClass('dark')

    await userEvent.click(screen.getByRole('button', { name: 'Tuỳ chỉnh đọc' }))
    await userEvent.click(await screen.findByRole('radio', { name: 'Giấy ấm' }))
    expect(reader).toHaveAttribute('data-reader-theme', 'sepia')
    expect(reader).toHaveClass('scheme-sepia')
    expect(reader).not.toHaveClass('dark')
    await waitFor(async () =>
      expect(await saved()).toEqual([
        { key: 'reader.surface', value: '"sepia"' },
        { key: 'story.reader.theme', value: '"sepia"' },
      ]),
    )

    await userEvent.click(screen.getByRole('switch', { name: 'Theo giao diện app' }))
    expect(reader).not.toHaveAttribute('data-reader-theme')
    expect(reader).not.toHaveClass('scheme-sepia')
    await waitFor(async () =>
      expect(await saved()).toEqual([
        { key: 'reader.surface', value: '"default"' },
        { key: 'story.reader.theme', value: '"auto"' },
      ]),
    )
  })
})
