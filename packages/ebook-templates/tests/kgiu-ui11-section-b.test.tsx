import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DefaultCueTable } from '../src/core/primitives/book-cue-table.tsx'
import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
} from '../src/core/renderer/index.ts'
import type { EbookBlock, EbookChapterDocument } from '../src/core/schema/index.ts'
import { repeatedHeadSpan, textEm, wordBankColumns } from '../src/series/korean-grammar-in-use/cue-table-helpers.tsx'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

type Level = 'beginner' | 'intermediate' | 'advanced'

function makeHost(translations: Record<string, string>): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-u11-b', chapterId: 'ch-u11-b', revisionId: 'rev-u11-b' },
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick }) => <button type="button" onClick={onClick}>{children}</button>,
      Input: ({ value, onChange }) => <input value={value} onChange={(e) => onChange(e.target.value)} />,
      Textarea: ({ value, onChange }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} />,
    },
    resolveMediaUrl: (id) => `https://media.example/${id}.webp`,
    answers: {},
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation: true,
    translationLang: 'en',
    translations,
  }
}

async function draw(level: Level, blocks: unknown[], opts: { pageKind?: string; translations?: Record<string, string> } = {}) {
  const volume = await loadVolumeDefinition(`korean-grammar-in-use/${level}`)
  const document = {
    schemaVersion: 1,
    templateKey: `korean-grammar-in-use/${level}`,
    pages: [{ pageId: 'p1', pageLabel: '1', pageKind: opts.pageKind, blocks: blocks as EbookBlock[] }],
  } as unknown as EbookChapterDocument
  return render(<EbookChapterRenderer document={document} host={makeHost(opts.translations ?? {})} volume={volume!} mode="crafted" />).container
}

const example = (blockId: string, lines: unknown[], extra: Record<string, unknown> = {}) => ({
  blockId,
  kind: 'example-box',
  blockVersion: 1,
  appearance: 'prose',
  payload: { lines },
  ...extra,
})
const note = (blockId: string, payload: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  blockId,
  kind: 'page-note',
  blockVersion: 1,
  appearance: 'prose',
  payload: { tone: 'info', body: '설명 문장', ...payload },
  ...extra,
})
const table = (blockId: string, appearance: string | undefined, payload: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  blockId,
  kind: 'cue-table',
  blockVersion: 1,
  appearance,
  payload: { headers: ['하나', '둘'], rows: [{ lineId: `${blockId}-r1`, cells: ['가', '나'] }], ...payload },
  ...extra,
})

describe('UI-11 section B: tables', () => {
  const groups = [{ label: '묶음', span: 2 }, { label: '', span: 1 }]
  const headers = ['첫째', '둘째', '셋째']

  it('US2-8: a blank group label merges with the head under it in KGIU, and stays an empty cell for other books', async () => {
    const c = await draw('beginner', [table('t1', 'rule', { headers, columnGroups: groups, rows: [{ lineId: 'r1', cells: ['가', '나', '다'] }] })])
    const [top, second] = [...c.querySelectorAll('[data-block="t1"] thead tr:not(.sr-only)')]
    expect([...top!.children].map((n) => [n.textContent, n.getAttribute('rowspan'), n.getAttribute('colspan')])).toEqual([
      ['묶음', null, '2'],
      ['셋째', '2', null],
    ])
    expect([...second!.children].map((n) => n.textContent)).toEqual(['첫째', '둘째'])

    const plain = render(<DefaultCueTable headers={headers} columnGroups={groups} rows={[['가', '나', '다']]} fallbackLabel="표" />).container
    const rows = [...plain.querySelectorAll('thead tr')]
    expect(rows[0]!.lastElementChild!.textContent).toBe('')
    expect(rows[1]!.children).toHaveLength(3)
  })

  it('US2-13: number tables mark only the readings that need the smaller size', async () => {
    const cells = ['12', '1,234,567', '열둘 (= 두 개)']
    const c = await draw('beginner', [
      table('t1', 'number-table', { headers, headerHidden: true, rows: [{ lineId: 'r1', cells }] }),
      table('t2', 'rule', { headers, rows: [{ lineId: 'r2', cells }] }),
    ])
    expect([...c.querySelectorAll('[data-block="t1"] [data-number-cell="long"]')].map((n) => n.textContent)).toEqual(cells.slice(1))
    expect(c.querySelector('[data-block="t2"] [data-number-cell]')).toBeNull()
    expect(textEm('가1')).toBeCloseTo(1.6)
  })

  it('UO2-39: repeated column pairs are found from the heads', () => {
    expect(repeatedHeadSpan(['원형', '활용', '원형', '활용'])).toBe(2)
    expect(repeatedHeadSpan(['원형', '활용', '원형', '다른'])).toBeUndefined()
    expect(repeatedHeadSpan(['원형', '활용'])).toBeUndefined()
  })

  it('US2-30: a footnote translation takes its own line without repeating the sign', async () => {
    const c = await draw('beginner', [table('t1', 'forms', { footnote: '* 특별한 꼴' })], { translations: { 'footnote:t1': '* Special form' } })
    const foot = c.querySelector('[data-table-footnote]')!
    expect(foot.children).toHaveLength(2)
    expect(foot.children[0]!.textContent).toBe('* 특별한 꼴')
    expect(foot.querySelector('[data-footnote-translation]')!.textContent).toBe('Special form')
  })

  it('UO2-32: a cell line that opens with ☞ is marked as a pointer', async () => {
    const c = await draw('advanced', [
      table('t1', 'compare-table', {
        rows: [{ lineId: 'r1', cells: [{ cellId: 'c1', text: '', lines: [{ lineId: 'x1', text: '• 예문' }, { lineId: 'x2', text: '☞ 풀이' }] }, '나'] }],
      }),
    ])
    expect(c.querySelector('[data-cell-line-kind="pointer"]')!.textContent).toContain('풀이')
  })
})

describe('UI-11 section B: examples and notes', () => {
  it('TC 59, 60: speech is wrapped on its own and wide labels widen the column of their box only', async () => {
    const c = await draw('intermediate', [
      example('e1', [{ lineId: 'l1', speaker: '가', text: '첫 말' }, { lineId: 'l2', text: '= 같은 말' }]),
      example('e2', [{ lineId: 'l3', speaker: '하늘', text: '이름 있는 말' }]),
      example('e3', [{ lineId: 'l4', speaker: '(1) 가', text: '번호 있는 말' }]),
    ])
    expect(c.querySelector('[data-block="e1"] [data-line-text]')!.textContent).toBe('첫 말')
    expect(c.querySelector('[data-block="e1"] [data-speaker-names]')).toBeNull()
    expect(c.querySelector('[data-block="e2"] [data-speaker-names]')!.getAttribute('data-speaker-names')).toBe('names')
    expect(c.querySelector('[data-block="e3"] [data-speaker-names]')!.getAttribute('data-speaker-names')).toBe('labels')
  })

  it('UO2-34, 39: note markers say whether they are a number or a sign', async () => {
    const c = await draw('beginner', [note('n1', { marker: '1' }), note('n2', { marker: '*' })])
    expect([...c.querySelectorAll('.kgiu-note-marker')].map((n) => n.getAttribute('data-marker-kind'))).toEqual(['number', 'sign'])
  })

  it('UO2-10, 29: examples follow the paragraph above them; rule tables outside a note sheet keep the page width', async () => {
    const line = [{ lineId: 'a', text: '예문' }]
    const frame = { frameId: 'f1', kind: 'note' }
    const c = await draw('beginner', [
      note('n0', {}),
      example('plain', line),
      note('n1', { marker: '1' }),
      example('numbered', line),
      table('ruleT', 'rule', {}),
      table('formsT', 'forms', {}),
      note('n2', { marker: '1' }, { frame }),
      table('framedT', 'rule', {}, { frame }),
    ])
    const inside = (id: string, attr: string) => c.querySelector(`[data-block="${id}"]`)!.closest(`[${attr}]`) !== null
    expect(inside('plain', 'data-kgiu-under-note')).toBe(true)
    expect(inside('numbered', 'data-kgiu-under-marker')).toBe(true)
    expect(inside('numbered', 'data-kgiu-under-note')).toBe(false)
    expect(inside('ruleT', 'data-kgiu-under-marker')).toBe(false)
    expect(inside('formsT', 'data-kgiu-under-marker')).toBe(true)
    expect(inside('framedT', 'data-kgiu-under-marker')).toBe(true)
  })
})

describe('UI-11 section B: Tip, word bank, chapter opener', () => {
  const tip = (blockId: string, count: number, extra: Record<string, unknown> = {}) => ({
    blockId,
    kind: 'glossary-box',
    blockVersion: 1,
    payload: { title: 'Tip', entries: Array.from({ length: count }, (_, i) => ({ vocabId: `${blockId}-v${String(i)}`, term: `낱말${String(i)}` })) },
    ...extra,
  })

  it('UO2-8, 9: the Tip shares a wrapping row with its lines, and four entries make two columns', async () => {
    const frame = { frameId: 'f1', kind: 'note' }
    const c = await draw('advanced', [
      example('e1', [{ lineId: 'l1', text: '예문' }], { frame }),
      tip('g1', 1, { frame }),
      { blockId: 'd1', kind: 'speaking-drill', blockVersion: 1, payload: { modelLines: [{ lineId: 'm1', speaker: '가', text: '말' }], cuePairs: [] } },
      tip('g2', 4),
    ])
    const [end, start] = [...c.querySelectorAll('[data-kgiu-with-tip]')]
    expect(end!.getAttribute('data-kgiu-with-tip')).toBe('end')
    expect(end!.querySelector('[data-tip-host] [data-block="e1"]')).not.toBeNull()
    expect(start!.querySelector('[data-tip-host]')!.textContent).toContain('말')
    expect(end!.querySelector('[class*="auto_auto"]')).toBeNull()
    expect(start!.querySelector('[data-tip-slot] [class*="auto_auto"]')).not.toBeNull()
  })

  it('UO2-33: a word bank keeps one row while it fits', () => {
    expect(wordBankColumns(['가다', '오다', '쉬다', '먹다'])).toBeUndefined()
    expect(wordBankColumns(Array.from({ length: 4 }, () => '아주 길게 쓴 표현'))).toBe(2)
    expect(wordBankColumns(Array.from({ length: 5 }, () => '아주 길게 쓴 표현'))).toBe(3)
  })

  it('US2-22: an opener card without a unit number is told apart', async () => {
    const head = (blockId: string, badge?: string) => ({ blockId, kind: 'section-heading', blockVersion: 1, payload: { title: 'Title', level: 1, badge } })
    const plain = await draw('beginner', [head('h1')], { pageKind: 'chapter-opener' })
    expect(plain.querySelector('.kgiu-beg-opener-card')!.getAttribute('data-opener-numbered')).toBe('false')
    cleanup()
    const numbered = await draw('beginner', [head('h1', 'Unit 3')], { pageKind: 'chapter-opener' })
    expect(numbered.querySelector('.kgiu-beg-opener-card')!.getAttribute('data-opener-numbered')).toBe('true')
  })
})
