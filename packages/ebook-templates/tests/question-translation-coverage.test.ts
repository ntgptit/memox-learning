import { describe, expect, it } from 'vitest'

import { checkTranslationKeyCoverage, extractRequiredTranslationKeys, type EbookBlock, type EbookChapterDocument } from '../src/core/schema/index.ts'

function chapterWith(...blocks: unknown[]): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-3',
    chapterAccent: 'primary',
    pages: [{ pageId: 'p1', pageOrder: 1, pageLabel: '31', side: 'right', pageKind: 'writing', blocks: blocks as EbookBlock[] }],
  }
}

const write = (prompt: string | undefined, itemPrompt?: string) => ({
  kind: 'exercise-write',
  blockId: 'w',
  exerciseVersion: 1,
  fallbackText: '쓰세요.',
  payload: { prompt, items: [{ itemId: 'w1', prompt: itemPrompt }] },
})

const fill = {
  kind: 'exercise-fill',
  blockId: 'f',
  exerciseVersion: 1,
  fallbackText: '쓰세요.',
  payload: { items: [{ itemId: 'f1', prompt: '누가 옵니까?', segments: [{ text: '친구가 옵니다.' }] }] },
}

const set = {
  kind: 'exercise-set',
  blockId: 's',
  exerciseVersion: 1,
  fallbackText: '듣고 답하세요.',
  payload: {
    prompt: '듣고 답하세요.',
    parts: [{ kind: 'exercise-write', partId: 'a', prompt: '왜 갔습니까?', payload: { items: [{ itemId: 's1', prompt: '어디입니까?' }] } }],
  },
}

const missing = (doc: EbookChapterDocument, translations: Record<string, string>) => checkTranslationKeyCoverage(doc, translations).missing

describe('translation coverage of printed questions', () => {
  it('reports the instruction and every question that have no translation', () => {
    expect(missing(chapterWith(write('다음을 쓰세요.', '무엇을 합니까?')), {})).toEqual(['itemPrompt:w:w1', 'prompt:w'])
    expect(missing(chapterWith(set), {})).toEqual(['itemPrompt:s:s1', 'partPrompt:s:a', 'prompt:s'])
  })

  it('does not ask for a question the book does not print', () => {
    expect(extractRequiredTranslationKeys(chapterWith(write(undefined)))).toEqual([])
  })

  it('does not ask for a question that holds no word, only marks or blanks', () => {
    expect(extractRequiredTranslationKeys(chapterWith(write(' ', '㉠')))).toEqual([])
    expect(extractRequiredTranslationKeys(chapterWith(write('( {{blank:㉡}} )', '{{blank}} 3)')))).toEqual([])
  })

  it('takes the translation stored under the item, as the reader does', () => {
    expect(missing(chapterWith(write(undefined, '무엇을 합니까?')), { 'item:w1': 'Bạn làm gì?' })).toEqual([])
  })

  it('asks for the own key of a question marked as an explanation, the only one the reader looks up for it', () => {
    const doc = { ...chapterWith(write(undefined, 'What is it?')), explanation: { language: 'en', keys: ['itemPrompt:w:w1'] } }
    expect(missing(doc, { 'item:w1': 'Đó là gì?' })).toEqual(['itemPrompt:w:w1'])
  })

  it('takes the translated sentence of a fill exercise, shown once it is answered, for its question', () => {
    expect(missing(chapterWith(fill), {})).toEqual(['itemPrompt:f:f1'])
    expect(missing(chapterWith(fill), { 'item:f1': 'Bạn tôi đến.' })).toEqual([])
  })
})
