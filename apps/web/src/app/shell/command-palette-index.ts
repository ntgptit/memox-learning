import { deckDisplayName, DeckRepository, searchKey } from '@/features/catalogue'
import { defineStatement, queryAll } from '@/infrastructure/powersync/sql-statement'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import selectPaletteCardsSql from './sql/select-palette-cards.sql?raw'
import selectPaletteEbooksSql from './sql/select-palette-ebooks.sql?raw'
import selectPaletteExamsSql from './sql/select-palette-exams.sql?raw'
import selectPaletteStoriesSql from './sql/select-palette-stories.sql?raw'

interface PaletteCardRow {
  id: string
  deck_id: string
  first_text: string | null
  second_text: string | null
}

interface PaletteExamRow {
  exam_id: string
  exam: string | null
  format: string | null
  total_questions: number
}

interface PaletteStoryRow {
  id: string
  title: string
  description: string | null
}

interface PaletteEbookRow {
  id: string
  title: string
  level: string | null
  series_title: string
  chapter_count: number | null
}

export interface PaletteEbookSource {
  id: string
  title: string
  level: string | null
  seriesTitle: string
  chapterCount?: number | null
}

export interface PaletteSnapshotOptions {
  ebookKeywords?: string
}

const selectPaletteCards = defineStatement<[], PaletteCardRow>(selectPaletteCardsSql)
const selectPaletteEbooks = defineStatement<[], PaletteEbookRow>(selectPaletteEbooksSql)
const selectPaletteExams = defineStatement<[], PaletteExamRow>(selectPaletteExamsSql)
const selectPaletteStories = defineStatement<[], PaletteStoryRow>(selectPaletteStoriesSql)

export interface PaletteDeckEntry {
  id: string
  name: string
  searchText: string
}

export interface PaletteCardEntry {
  id: string
  deckId: string
  firstText: string
  secondText: string
  deckName: string
  searchText: string
}

export interface PaletteExamEntry {
  examId: string
  title: string
  formatName: string
  searchText: string
}

export interface PaletteStoryEntry {
  id: string
  title: string
  description: string
  searchText: string
}

export interface PaletteEbookEntry {
  id: string
  title: string
  seriesTitle: string
  level: string
  subtitle: string
  chapterCount: number | null
  searchText: string
}

export const PALETTE_EBOOK_KEYWORDS = 'sach giao trinh ebook ebooks book books 교재 책'

export interface PaletteSnapshot {
  decks: readonly PaletteDeckEntry[]
  cards: readonly PaletteCardEntry[]
  exams: readonly PaletteExamEntry[]
  ebooks: readonly PaletteEbookEntry[]
  stories: readonly PaletteStoryEntry[]
}

export const EMPTY_PALETTE_SNAPSHOT: PaletteSnapshot = {
  decks: [],
  cards: [],
  exams: [],
  ebooks: [],
  stories: [],
}

export const PALETTE_TABLES = ['decks', 'cards', 'card_sides', 'exam_versions', 'ebooks', 'ebook_series', 'ebook_chapters', 'stories'] as const

function parseJsonObject<T>(raw: string | null, fallback: T): T {
  if (raw === null || raw === '') return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function matchPaletteScore(haystack: string, query: string): number {
  const normalizedQuery = searchKey(query)
  if (normalizedQuery === '') return 1
  const words = normalizedQuery.split(' ').filter((word) => word !== '')
  if (words.length === 0) return 1
  const text = searchKey(haystack)
  if (text === normalizedQuery) return 4
  if (text.startsWith(normalizedQuery)) return 3
  if (text.includes(normalizedQuery)) return 2
  if (words.every((word) => text.includes(word))) return 1
  return 0
}

export function filterPaletteEntries<T>(entries: readonly T[], query: string, textOf: (entry: T) => string, limit: number): T[] {
  const normalized = searchKey(query)
  if (normalized === '') return entries.slice(0, limit)
  const scored: { entry: T; score: number; index: number }[] = []
  entries.forEach((entry, index) => {
    const score = matchPaletteScore(textOf(entry), normalized)
    if (score > 0) scored.push({ entry, score, index })
  })
  scored.sort((a, b) => b.score - a.score || a.index - b.index)
  return scored.slice(0, limit).map((item) => item.entry)
}

export function paletteEbookSubtitle(title: string, seriesTitle: string, level: string): string {
  const titleKey = searchKey(title)
  const parts: string[] = []
  for (const part of [seriesTitle.trim(), level.trim()]) {
    if (part === '') continue
    const partKey = searchKey(part)
    if (titleKey.includes(partKey) || parts.some((existing) => searchKey(existing) === partKey)) continue
    parts.push(part)
  }
  return parts.join(' · ')
}

export function buildPaletteEbookEntries(sources: readonly PaletteEbookSource[], extraKeywords = ''): PaletteEbookEntry[] {
  return sources.flatMap((source) => {
    const title = source.title.trim()
    if (title === '') return []
    const seriesTitle = source.seriesTitle.trim()
    const level = source.level?.trim() ?? ''
    const chapterCount = source.chapterCount === null || source.chapterCount === undefined ? null : Number(source.chapterCount)
    return [
      {
        id: source.id,
        title,
        seriesTitle,
        level,
        subtitle: paletteEbookSubtitle(title, seriesTitle, level),
        chapterCount,
        searchText: searchKey(`${title} ${seriesTitle} ${level} ${PALETTE_EBOOK_KEYWORDS} ${extraKeywords}`),
      },
    ]
  })
}

async function safeRead<T>(read: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await read()
  } catch {
    return fallback
  }
}

export async function readPaletteSnapshot(database: SqlDatabase, options: PaletteSnapshotOptions = {}): Promise<PaletteSnapshot> {
  const deckRepository = new DeckRepository(database)
  const [rawDecks, rawCards, rawExams, rawEbooks, rawStories] = await Promise.all([
    safeRead(() => deckRepository.list(), []),
    safeRead(() => queryAll(database, selectPaletteCards, []), []),
    safeRead(() => queryAll(database, selectPaletteExams, []), []),
    safeRead(() => queryAll(database, selectPaletteEbooks, []), []),
    safeRead(() => queryAll(database, selectPaletteStories, []), []),
  ])

  const decks: PaletteDeckEntry[] = rawDecks
    .filter((deck) => !deck.isHidden)
    .map((deck) => {
      const name = deckDisplayName(deck)
      return {
        id: deck.id,
        name,
        searchText: searchKey(`${deck.firstName} ${deck.secondName ?? ''}`),
      }
    })

  const deckNameById = new Map(decks.map((deck) => [deck.id, deck.name]))

  const cards: PaletteCardEntry[] = rawCards.flatMap((row) => {
    const firstText = row.first_text?.trim() ?? ''
    const secondText = row.second_text?.trim() ?? ''
    if (firstText === '' && secondText === '') return []
    const deckName = deckNameById.get(row.deck_id) ?? ''
    return [
      {
        id: row.id,
        deckId: row.deck_id,
        firstText,
        secondText,
        deckName,
        searchText: searchKey(`${firstText} ${secondText} ${deckName}`),
      },
    ]
  })

  const seenExams = new Set<string>()
  const exams: PaletteExamEntry[] = []
  for (const row of rawExams) {
    if (seenExams.has(row.exam_id)) continue
    seenExams.add(row.exam_id)
    const exam = parseJsonObject<{ code?: string; title?: string }>(row.exam, {})
    const format = parseJsonObject<{ name?: string; code?: string }>(row.format, {})
    const title = exam.title?.trim() ?? ''
    if (title === '') continue
    const formatName = format.name?.trim() ?? ''
    exams.push({
      examId: row.exam_id,
      title,
      formatName,
      searchText: searchKey(`${title} ${exam.code ?? ''} ${formatName} ${format.code ?? ''}`),
    })
  }

  const ebooks = buildPaletteEbookEntries(
    rawEbooks.map((row) => ({
      id: row.id,
      title: row.title,
      level: row.level,
      seriesTitle: row.series_title,
      chapterCount: row.chapter_count,
    })),
    options.ebookKeywords,
  )

  const stories: PaletteStoryEntry[] = rawStories.flatMap((row) => {
    const title = row.title.trim()
    if (title === '') return []
    const description = row.description?.trim() ?? ''
    return [
      {
        id: row.id,
        title,
        description,
        searchText: searchKey(`${title} ${description}`),
      },
    ]
  })

  return { decks, cards, exams, ebooks, stories }
}
