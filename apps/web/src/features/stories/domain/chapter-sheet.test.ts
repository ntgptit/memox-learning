import { describe, expect, it } from 'vitest'

import { chapterSheetFileName, chapterSheetRows, readChapterSheet } from './chapter-sheet'
import { DEFAULT_LIMITS } from './story-editing'
import type { EditorBlock } from './story-editor-blocks'
import type { EditorTerm } from './story-glossary'

const LANGUAGES = [
  { id: 900, code: 'vi' },
  { id: 901, code: 'en' },
]
const term = (id: string, start: number, length: number): EditorTerm => ({ id, start, length, meanings: { 900: 'n' }, transcription: '', partOfSpeechId: null, lemma: '', note: '', needsReview: false })
const BLOCKS: EditorBlock[] = [
  { id: 'h', kind: 'heading', markup: 'Title', translations: { 900: 'Tựa' }, terms: [] },
  { id: 't', kind: 'text', markup: '**a** b sun', translations: { 900: 'a b mặt trời', 901: 'a b sun' }, terms: [term('sun', 4, 3)] },
  { id: 'i', kind: 'image', assetId: 'm', caption: 'cap' },
  { id: 'd', kind: 'divider' },
]
let counter = 0
const newId = () => `new-${++counter}`
const read = (rows: string[][], current: readonly EditorBlock[] = BLOCKS) => readChapterSheet(rows, current, LANGUAGES, DEFAULT_LIMITS, newId)
const HEADER = ['id', 'kind', 'text', 'vi', 'en']

describe('chapterSheetRows (STY-84)', () => {
  it('writes the header, the markup as typed and blank text for images and dividers', () => {
    expect(chapterSheetRows(BLOCKS, LANGUAGES)).toEqual([
      HEADER,
      ['h', 'heading', 'Title', 'Tựa', ''],
      ['t', 'text', '**a** b sun', 'a b mặt trời', 'a b sun'],
      ['i', 'image', '', '', ''],
      ['d', 'divider', '', '', ''],
    ])
  })
})

describe('readChapterSheet', () => {
  it('reads back what it wrote, words included (AC-ML09)', () => {
    const result = read(chapterSheetRows(BLOCKS, LANGUAGES))
    expect(result).toEqual({ ok: true, blocks: BLOCKS, summary: { kept: 4, added: 0, removed: 0, languages: ['vi', 'en'], ignoredColumns: [] } })
  })

  it('takes the file as the whole chapter: new rows get new ids, missing blocks go, a divider drops the text (STY-86)', () => {
    const result = read([HEADER, ['', '', 'New one', 'Mới', ''], ['stranger', 'quote', 'Q', '', ''], ['t', 'divider', '', '', ''], ['i', 'image', '', '', '']])
    if (!result.ok) throw new Error('expected ok')
    expect(result.blocks).toEqual([
      { id: 'new-1', kind: 'text', markup: 'New one', translations: { 900: 'Mới' }, terms: [] },
      { id: 'new-2', kind: 'quote', markup: 'Q', translations: {}, terms: [] },
      { id: 't', kind: 'divider' },
      BLOCKS[2],
    ])
    expect(result.summary).toMatchObject({ kept: 2, added: 2, removed: 2 })
  })

  it('keeps the translations of a language with no column, and drops one whose cell is blank (STY-87)', () => {
    const result = read([['id', 'text', 'vi'], ['t', '**a** b sun', '']])
    if (!result.ok) throw new Error('expected ok')
    expect(result.blocks[0]).toMatchObject({ id: 't', translations: { 901: 'a b sun' } })
    expect(result.summary.languages).toEqual(['vi'])
  })

  it('moves the words of a block whose text changed and flags the ones the change touched (STY-88)', () => {
    const shifted = read([['id', 'text'], ['t', 'xx **a** b sun']])
    if (!shifted.ok) throw new Error('expected ok')
    expect(shifted.blocks[0]).toMatchObject({ terms: [{ id: 'sun', start: 7, needsReview: false }] })
    const touched = read([['id', 'text'], ['t', '**a** b moon']])
    if (!touched.ok) throw new Error('expected ok')
    expect(touched.blocks[0]).toMatchObject({ terms: [{ id: 'sun', needsReview: true }] })
  })

  describe('refuses the whole file on any error (STY-89)', () => {
    const errorsOf = (rows: string[][]) => {
      const result = read(rows)
      if (result.ok) throw new Error('expected errors')
      expect(result).not.toHaveProperty('blocks')
      return result.errors
    }
    it('an unknown kind', () => expect(errorsOf([HEADER, ['', '', 'ok', '', ''], ['', 'poem', 'x', '', '']])).toEqual([{ code: 'unknown_kind', row: 3 }]))
    it('a repeated id', () => expect(errorsOf([HEADER, ['h', '', 'a', '', ''], ['h', '', 'b', '', '']])).toEqual([{ code: 'duplicate_id', row: 3 }]))
    it('an empty text', () => expect(errorsOf([HEADER, ['', 'text', '', 'x', '']])).toEqual([{ code: 'empty_text', row: 2 }]))
    it('a text too long once the marks are gone', () => expect(errorsOf([HEADER, ['', '', `**${'x'.repeat(5001)}**`, '', '']])).toEqual([{ code: 'text_too_long', row: 2 }]))
    it('a translation too long', () => expect(errorsOf([HEADER, ['', '', 'ok', '', 'y'.repeat(5001)]])).toEqual([{ code: 'translation_too_long', row: 2, language: 'en' }]))
    it('an image row that is no image of the chapter', () => expect(errorsOf([HEADER, ['x', 'image', '', '', '']])).toEqual([{ code: 'image_not_found', row: 2 }]))
    it('the id of an image with another kind', () => expect(errorsOf([HEADER, ['i', 'text', 'x', '', '']])).toEqual([{ code: 'image_kind_mismatch', row: 2 }]))
    it('no text column', () => expect(errorsOf([['id', 'vi'], ['t', 'x']])).toEqual([{ code: 'missing_text_column' }]))
    it('no rows', () => expect(errorsOf([HEADER])).toEqual([{ code: 'no_rows' }]))
  })

  it('reads a file of any number of rows (STY-06, STY-85)', () => {
    const result = read([['text'], ...Array.from({ length: 3000 }, (_, index) => [`Line ${index}`])], [])
    if (!result.ok) throw new Error('expected ok')
    expect(result.blocks).toHaveLength(3000)
  })

  it('reads a file saved by Excel or Sheets: BOM, spaces and case in headers, blank rows at the end, extra columns (Review Focus 5)', () => {
    const result = read([['﻿ ID ', ' Text ', 'VI', 'note'], ['h', 'Title', 'Tựa', 'x'], ['', '', '', ''], [' ', '', ''], []], [BLOCKS[0] as EditorBlock])
    expect(result).toEqual({ ok: true, blocks: [BLOCKS[0]], summary: { kept: 1, added: 0, removed: 0, languages: ['vi'], ignoredColumns: ['note'] } })
  })
})

describe('chapterSheetFileName', () => {
  it('replaces the characters a file name cannot hold and adds .xlsx', () => {
    expect(chapterSheetFileName('Chương 1: Đi/về')).toBe('Chương 1- Đi-về.xlsx')
    expect(chapterSheetFileName('  ')).toBe('chapter.xlsx')
  })
})
