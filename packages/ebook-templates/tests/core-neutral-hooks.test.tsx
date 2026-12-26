import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import { ebookChapterDocumentSchema, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

const host: EbookRuntimeHost = {
  sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
  t: (key) => key,
  controls: { Button: () => null, Input: () => null, Textarea: () => null },
  resolveMediaUrl: () => null,
  answers: {},
  onAnswerChange: vi.fn(),
  onCheckBlock: vi.fn(),
  onRequestResetBlock: vi.fn(),
  savedVocabKeys: new Set(),
  onOpenVocab: vi.fn(),
  onPlayAudio: vi.fn(),
  audioState: { activeCueId: null, status: 'idle' },
  showTranslation: true,
  translationLang: 'vi',
  translations: { 'line:hk-br-1': 'dòng một', 'line:hk-mail-1': 'thư một', 'line:hk-mail-2': 'trích', 'line:hk-sms-1': 'tin một', 'line:hk-ex-2': 'chú thích' },
}

const artifact = (variant: string, id: string, lines: readonly string[]) => ({
  kind: 'artifact-card' as const,
  blockId: `hk-${id}`,
  payload: { variant, title: '모임 안내', lines: lines.map((text, idx) => ({ lineId: `hk-${id}-${String(idx + 1)}`, text })) },
})

const DOCUMENT: EbookChapterDocument = ebookChapterDocumentSchema.parse({
  schemaVersion: 1,
  templateKey: 'topik/topik-2-recipe',
  pages: [
    {
      pageId: 'hk-p1',
      pageOrder: 1,
      pageLabel: '1',
      pageKind: 'lesson',
      blocks: [
        artifact('browser-window', 'br', ['토요일에 도서관에서 만납니다.', '같이 공부할 분을 찾습니다.']),
        artifact('email', 'mail', ['이번 모임은 회의실에서 합니다.', '> 모임은 몇 시에 시작해요?', '저녁 일곱 시에 시작합니다.']),
        artifact('sms', 'sms', ['내일 세 시에 만나요.', '장소는 도서관 앞입니다.']),
        {
          kind: 'example-box',
          blockId: 'hk-ex',
          payload: {
            lines: [
              { lineId: 'hk-ex-1', text: '읽지 말고 고르십시오', role: 'callout' },
              { lineId: 'hk-ex-2', text: '① 비교　② 비교', role: 'caption' },
            ],
          },
        },
      ],
    },
  ],
})

async function renderBook(): Promise<HTMLElement> {
  const volume = await loadVolumeDefinition('topik/topik-2-recipe')
  return render(<EbookChapterRenderer document={DOCUMENT} host={host} volume={volume} mode="crafted" activePageId={null} />).container
}

const blank = (blankId: string, answer: string) => ({ kind: 'blank' as const, blankId, acceptedAnswers: [answer], size: 'm' as const })
const twoLines = (id: string) => [
  { lineId: `${id}a`, speaker: '가', segments: [{ kind: 'text' as const, text: '무엇이 보여요?' }] },
  { lineId: `${id}b`, speaker: '나', segments: [blank(`${id}b-b`, '별'), { kind: 'text' as const, text: '이 보여요.' }] },
]

/** One item of every shape that draws a row, a head line or a picture beside its lines, each with a picture. */
const ROWS_DOCUMENT = {
  schemaVersion: 1,
  pages: [
    {
      pageId: 'hk-rows',
      pageOrder: 1,
      pageLabel: '1',
      pageKind: 'lesson',
      blocks: [
        {
          kind: 'exercise-fill',
          blockId: 'hk-single',
          exerciseVersion: 1,
          payload: {
            prompt: '그림을 보고 쓰십시오.',
            items: [
              { itemId: 'hk-s1', assetId: 'pic', acceptedAnswers: ['별'] },
              { itemId: 'hk-s2', assetId: 'pic', promptBefore: '밤에 보여요', acceptedAnswers: ['달'] },
              { itemId: 'hk-s3', assetId: 'pic', promptBefore: '낮에', promptAfter: '가 보여요.', acceptedAnswers: ['해'] },
            ],
          },
        },
        {
          kind: 'exercise-fill',
          blockId: 'hk-lines',
          exerciseVersion: 1,
          payload: { prompt: '대화를 완성하십시오.', items: [{ itemId: 'hk-l1', assetId: 'pic', lines: twoLines('hk-l1') }] },
        },
        {
          kind: 'exercise-choice',
          blockId: 'hk-choice',
          exerciseVersion: 1,
          payload: {
            prompt: '알맞은 것을 고르십시오.',
            items: [
              { itemId: 'hk-c1', assetId: 'pic', prompt: '밤에 무엇이 보여요?', options: [{ optionId: 'a', label: '① 별이 보여요.' }, { optionId: 'b', label: '② 해가 보여요.' }, { optionId: 'c', label: '③ 비가 와요.' }], correctOptionIds: ['a'] },
              { itemId: 'hk-c2', assetId: 'pic', prompt: '낮에는 달이 밝아요.', options: [{ optionId: 'o', label: '○' }, { optionId: 'x', label: '×' }], correctOptionIds: ['x'] },
            ],
          },
        },
        { kind: 'vocab-grid', blockId: 'hk-vocab', payload: { entries: [{ vocabId: 'hk-v1', term: '별' }, { vocabId: 'hk-v2', term: '달' }] } },
        { kind: 'glossary-box', blockId: 'hk-glossary', payload: { entries: [{ vocabId: 'hk-g1', term: '구름' }, { vocabId: 'hk-g2', term: '바람' }] } },
      ],
    },
  ],
}

async function renderRows(templateKey: string): Promise<HTMLElement> {
  const volume = await loadVolumeDefinition(templateKey)
  const document = ebookChapterDocumentSchema.parse({ ...ROWS_DOCUMENT, templateKey })
  const wrong = { value: { kind: 'text' as const, value: '오답' }, exerciseVersion: 1, checked: true }
  const rowsHost: EbookRuntimeHost = {
    ...host,
    resolveMediaUrl: () => 'data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22/%3E',
    answers: { 'hk-single:hk-s1': wrong, 'hk-single:hk-s2': wrong, 'hk-single:hk-s3': wrong },
  }
  return render(<EbookChapterRenderer document={document} host={rowsHost} volume={volume} mode="crafted" activePageId={null} />).container
}

const flexBoxes = (root: ParentNode): Element[] => all(root, '*').filter((el) => el.classList.contains('flex'))
const holds = (selector: string) => (el: Element) => el.querySelector(selector) !== null
const holdsDirectly = (selector: string) => (el: Element) => [...el.children].some((child) => child.matches(selector))

const all = (root: ParentNode, selector: string): Element[] => [...root.querySelectorAll(selector)]

/**
 * A series styles a part of a Core block through the attribute Core puts on that part, never through the tags around it. Each case
 * sets the tag path a series stylesheet used to follow beside the attribute that replaces it: the two pick the very same elements.
 */
describe('the neutral hooks of Core a series stylesheet may hold on to', () => {
  it('marks the printed text of every line of an artifact drawn as paragraphs', async () => {
    const block = (await renderBook()).querySelector('[data-artifact-variant="browser-window"]')!
    const byTags = all(block, '[data-artifact-lines] > div > span > span:first-child')
    expect(byTags).toHaveLength(2)
    expect(all(block, '[data-artifact-lines] [data-artifact-line-text]')).toEqual(byTags)
  })

  it('marks the printed text of a mail line, and a quoted line sits inside [data-artifact-quote]', async () => {
    const block = (await renderBook()).querySelector('[data-artifact-variant="email"]')!
    const byTags = all(block, '[data-artifact-lines] > div > span > span:first-child')
    expect(byTags.map((el) => el.textContent)).toEqual(['이번 모임은 회의실에서 합니다.', '저녁 일곱 시에 시작합니다.'])
    const marked = all(block, '[data-artifact-lines] [data-artifact-line-text]')
    expect(marked).toHaveLength(3)
    expect(marked.filter((el) => el.closest('[data-artifact-quote]') === null)).toEqual(byTags)
  })

  it('marks the printed text of a text-message bubble, not its translation', async () => {
    const block = (await renderBook()).querySelector('[data-artifact-variant="sms"]')!
    const byTags = all(block, '.eb-artifact-sms-bubble > p:not(.eb-muted-ink)')
    expect(byTags).toHaveLength(2)
    expect(all(block, '.eb-artifact-sms-bubble [data-artifact-line-text]')).toEqual(byTags)
    expect(all(block, '.eb-artifact-sms-bubble > p.eb-muted-ink')).toHaveLength(1)
  })

  it('marks every caption under an example frame, and the printed text inside it', async () => {
    const box = (await renderBook()).querySelector('[data-example-captioned]')!
    const byTags = all(box, ':scope > div:not(.tr-example)')
    expect(byTags).toHaveLength(1)
    expect(all(box, ':scope > [data-line-role="caption"]')).toEqual(byTags)
    const textByTags = all(box, ':scope > div:not(.tr-example) p')
    expect(textByTags).toHaveLength(1)
    expect(all(box, ':scope > [data-line-role="caption"] [data-slot="source-text"]')).toEqual(textByTags)
  })
})

/**
 * A series lays out a row of an exercise through the role Core names on each box of the row, never through the utility class that
 * happens to draw the box. Each case sets the boxes a stylesheet used to find by `.flex` or `.grid` beside the hook that names them.
 */
describe('the boxes of an exercise row a series stylesheet may hold on to', () => {
  it('names the body beside the number in every numbered row', async () => {
    const root = await renderRows('korean-general/book-1')
    const rows = all(root, '[data-numbered-row]')
    expect(rows.length).toBeGreaterThanOrEqual(6)
    for (const row of rows) expect(all(row, ':scope > [data-row-body]'), row.outerHTML.slice(0, 80)).toEqual([row.lastElementChild])
  })

  it('names the head line of a single-blank item in its three shapes: every box of the row that holds its picture is named', async () => {
    const block = (await renderRows('korean-general/book-1')).querySelector('[data-block="hk-single"]')!
    const rows = all(block, '[data-numbered-row]')
    expect(rows).toHaveLength(3)
    for (const row of rows) {
      const aroundPicture = flexBoxes(row).filter(holds('[data-media-slot]'))
      expect(aroundPicture.length, row.textContent ?? '').toBeGreaterThanOrEqual(2)
      expect(aroundPicture.filter((el) => !el.matches('[data-row-body], [data-item-line]')).filter(holds('input[data-ebook-blank]'))).toEqual([])
      const withBadge = flexBoxes(row).filter(holdsDirectly('[data-grade-badge]'))
      expect(withBadge, 'the line that carries the mark of a checked answer').toHaveLength(1)
      expect(all(row, '[data-item-line]')).toEqual(withBadge)
    }
  })

  it.each(['korean-general/book-1', 'korean-grammar-in-use/beginner'])('names the row that sets a picture beside the lines of an item (%s)', async (templateKey) => {
    const block = (await renderRows(templateKey)).querySelector('[data-block="hk-lines"]')!
    const beside = flexBoxes(block).filter(holds('[data-media-slot]')).filter(holdsDirectly('[data-fill-lines]'))
    expect(beside).toHaveLength(1)
    expect(all(block, '[data-media-row]')).toEqual(beside)
  })

  it('names the body, the stem and the head line of a choice of two short answers', async () => {
    const item = (await renderRows('korean-general/book-1')).querySelector('[data-block="hk-choice"] [data-choice-layout="binary-compact"]')!
    const aroundPicture = flexBoxes(item.querySelector('[data-numbered-row]')!).filter(holds('[data-media-slot]'))
    expect(aroundPicture.map((el) => ['data-row-body', 'data-choice-body', 'data-choice-stem', 'data-item-line'].find((name) => el.hasAttribute(name)))).toEqual(['data-row-body', 'data-choice-body', 'data-choice-stem', 'data-item-line'])
  })

  it('names the cells of a word grid and of a glossary', async () => {
    const root = await renderRows('korean-general/book-1')
    for (const kind of ['vocab-grid', 'glossary-box']) {
      const grids = all(root, `[data-vocab-kind="${kind}"] *`).filter((el) => el.classList.contains('grid'))
      expect(grids, kind).toHaveLength(1)
      expect(all(root, `[data-vocab-kind="${kind}"] [data-vocab-cells]`), kind).toEqual(grids)
    }
  })
})

