import { describe, expect, it } from 'vitest'

import { parseCsv } from '@/infrastructure/spreadsheet/csv-parse'

import { csvFileName, DEFAULT_EXPORT_COLUMNS, EXPORT_COLUMNS, type ExportColumn, type ExportedCard } from '../domain/csv-export'
import { buildImportPlan, defaultMapping } from '../domain/csv-import-plan'
import { buildDeckCsv } from './deck-csv'

const LABELS: Record<ExportColumn, string> = {
  firstText: 'English',
  secondText: 'Vietnamese',
  firstTranscription: 'English (transcription)',
  firstExample: 'English (example)',
  secondTranscription: 'Vietnamese (transcription)',
  secondExample: 'Vietnamese (example)',
  firstNote: 'English (note)',
  secondNote: 'Vietnamese (note)',
  box: 'Box',
}
const card = (first: string, second: string, extra: { transcription?: string; example?: string; note?: string; box?: number } = {}): ExportedCard => ({
  first: { text: first, transcription: extra.transcription ?? null, example: extra.example ?? null, note: extra.note ?? null },
  second: { text: second, transcription: null, example: null, note: null },
  boxPosition: extra.box ?? null,
})

describe('buildDeckCsv', () => {
  it('writes a byte order mark, a header and one row per card', () => {
    const csv = buildDeckCsv(DEFAULT_EXPORT_COLUMNS, LABELS, [card('leaf', 'lá', { transcription: '/liːf/' }), card('tree', 'cây')])
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv.slice(1).split('\r\n')).toEqual([
      'English,Vietnamese,English (transcription),English (example),Vietnamese (transcription),Vietnamese (example)',
      'leaf,lá,/liːf/,,,',
      'tree,cây,,,,',
    ])
  })

  it('writes only the chosen columns, in the fixed order whatever order they are given in', () => {
    const csv = buildDeckCsv(['box', 'secondText', 'firstNote'], LABELS, [card('leaf', 'lá', { note: 'noun', box: 3 }), card('tree', 'cây')])
    expect(csv.slice(1).split('\r\n')).toEqual(['Vietnamese,English (note),Box', 'lá,noun,3', 'cây,,'])
  })

  it('can write every column', () => {
    expect(parseCsv(buildDeckCsv(EXPORT_COLUMNS, LABELS, [card('a', 'b')])).rows[0]).toHaveLength(EXPORT_COLUMNS.length)
  })

  it('quotes cells with commas, quotes and line breaks', () => {
    const csv = buildDeckCsv(DEFAULT_EXPORT_COLUMNS, LABELS, [card('a, b', 'say "hi"', { example: 'one\ntwo' })])
    expect(parseCsv(csv).rows[1]).toEqual(['a, b', 'say "hi"', '', 'one\ntwo', '', ''])
  })

  it('imports back to the same cards with the default mapping', () => {
    const csv = buildDeckCsv(DEFAULT_EXPORT_COLUMNS, LABELS, [card('leaf', 'lá'), card('mùa gặt', 'harvest')])
    const { rows } = parseCsv(csv)
    const plan = buildImportPlan(rows.slice(1), defaultMapping(rows[0]?.length ?? 0))
    expect(plan.ok && plan.cards.map((entry) => [entry.first.text, entry.second.text])).toEqual([
      ['leaf', 'lá'],
      ['mùa gặt', 'harvest'],
    ])
  })

  it('writes only the header for a deck without cards', () => {
    expect(buildDeckCsv(DEFAULT_EXPORT_COLUMNS, LABELS, []).slice(1).split('\r\n')).toHaveLength(1)
  })
})

describe('csvFileName', () => {
  it('keeps letters of any script and replaces the rest', () => {
    expect(csvFileName(' Từ vựng: Unit 1/2 ')).toBe('Từ-vựng-Unit-1-2.csv')
  })

  it('falls back when nothing is left', () => {
    expect(csvFileName('///')).toBe('deck.csv')
  })
})
