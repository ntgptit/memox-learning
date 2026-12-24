import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderInlineEmphasis } from '../src/core/primitives/index.ts'
import { EbookChapterRenderer, formatDefaultEbookMessage, type EbookHostMessageKey, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import { ebookBlockSchema, type EbookBlock, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { sentenceMarks } from '../src/series/korean-grammar-in-use/cue-table-helpers.tsx'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

function makeHost(extra: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-u13', chapterId: 'ch-u13', revisionId: 'rev-u13' },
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
    translations: {},
    ...extra,
  }
}

async function draw(level: string, block: unknown, host = makeHost()) {
  const volume = await loadVolumeDefinition(`korean-grammar-in-use/${level}`)
  const document = {
    schemaVersion: 1,
    templateKey: `korean-grammar-in-use/${level}`,
    pages: [{ pageId: 'p1', pageLabel: '1', blocks: [block as EbookBlock] }],
  } as unknown as EbookChapterDocument
  return render(<EbookChapterRenderer document={document} host={host} volume={volume!} mode="crafted" />).container
}

const words = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim()
const all = (root: Element, selector: string) => [...root.querySelectorAll(selector)]
const text = (value: string) => ({ kind: 'text', text: value })
const blank = (blankId: string) => ({ kind: 'blank', blankId, acceptedAnswers: ['바다'] })
const fill = (item: Record<string, unknown>) => ({
  blockId: 'fill', kind: 'exercise-fill', exerciseVersion: 1,
  payload: { prompt: '쓰세요.', items: [{ itemId: 'q1', segments: [text('산과 '), blank('b1')], ...item }] },
})
const choice = (item: Record<string, unknown>) => ({
  blockId: 'choice', kind: 'exercise-choice', exerciseVersion: 1,
  payload: {
    prompt: '고르세요.',
    items: [{ itemId: 'q1', options: [{ optionId: 'a', label: '산' }, { optionId: 'b', label: '강' }], correctOptionIds: ['a'], ...item }],
  },
})

describe('names printed on a picture', () => {
  const picture = { assetId: 'pic', alt: '두 사람' }

  it('takes one to four names, and only beside a picture', () => {
    const accepts = (item: Record<string, unknown>) => ebookBlockSchema.safeParse(fill(item)).success
    expect(accepts({ ...picture, pictureNames: ['하늘'] })).toBe(true)
    expect(accepts({ ...picture, pictureNames: ['가', '나', '다', '라'] })).toBe(true)
    expect(accepts({ ...picture, pictureNames: [] })).toBe(false)
    expect(accepts({ ...picture, pictureNames: [''] })).toBe(false)
    expect(accepts({ ...picture, pictureNames: ['가', '나', '다', '라', '마'] })).toBe(false)
    expect(accepts({ pictureNames: ['하늘'] })).toBe(false)
  })

  it('draws them under the picture, above its bubble, and keeps the spoken name of the bubble', async () => {
    const line = (lineId: string, extra: Record<string, unknown>) => ({ lineId, segments: [text('산에 가요. '), blank(lineId)], ...extra })
    const el = await draw('intermediate', fill({ ...picture, segments: undefined, pictureNames: ['하늘', '바다'], lines: [{ lineId: 'l0', speaker: '하늘', bubble: 'speech', segments: [text('산에 가요.')] }, line('l1', { speaker: '바다' })] }))
    const names = el.querySelector('[data-picture-names]')!
    expect(names.getAttribute('data-picture-names')).toBe('2')
    expect([...names.children].map(words)).toEqual(['하늘', '바다'])
    const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(follows(el.querySelector('img')!, names)).toBe(true)
    expect(follows(names, el.querySelector('[data-picture-bubbles]')!)).toBe(true)
    expect(all(el, '[data-picture-bubbles] .sr-only').map(words).join()).toContain('하늘')
  })

  it('draws nothing for an item without the field', async () => {
    const el = await draw('intermediate', fill(picture))
    expect(el.querySelector('img')).not.toBeNull()
    expect(el.querySelector('[data-picture-names]')).toBeNull()
  })
})

describe('text of a question', () => {
  it('keeps the signs that touch a blank with it', async () => {
    const el = await draw('intermediate', choice({ prompt: '산은 ‘{{blank}}’. 강은 크다.' }))
    const bound = el.querySelector('[data-inline-blank-bound]')
    expect(words(bound)?.startsWith('‘')).toBe(true)
    expect(words(bound)?.endsWith('’.')).toBe(true)
    expect(words(bound)).not.toContain('강은')
    expect(words(el)).toContain('강은 크다.')
  })

  it('leaves the text whole in a book whose kit does not ask for it', () => {
    const { container } = render(<p>{renderInlineEmphasis('산은 ‘{{blank}}’. 강은 크다.')}</p>)
    expect(container.querySelector('[data-inline-blank-bound]')).toBeNull()
    expect([...container.querySelector('p')!.childNodes].map((n) => n.textContent)).toEqual(['산은 ‘', '\u00A0', '’. 강은 크다.'])
  })

  it('names the parts of every line, so the kit can put the words in one column', async () => {
    const lines = [{ lineId: 'l1', speaker: '가', text: '산이 높아요?' }, { lineId: 'l2', speaker: '나', text: '네, 높아요.' }]
    const el = await draw('intermediate', choice({ lines }))
    expect(all(el, '[data-choice-line]').map((n) => n.getAttribute('data-choice-line'))).toEqual(['l1', 'l2'])
    expect(all(el, '[data-choice-line-speaker]').map(words)).toEqual(['가:', '나:'])
    expect(all(el, '[data-choice-line-text]').map(words)).toEqual(['산이 높아요?', '네, 높아요.'])
  })

  it('puts the grade under the question until the screen is wide', async () => {
    const el = await draw('intermediate', choice({ sourceLabel: '1', prompt: '산은 어디에 있어요?', options: ['가', '나', '다', '라'].map((label, idx) => ({ optionId: `o${idx}`, label })), correctOptionIds: ['o0'] }))
    const head = el.querySelector('[data-choice-head]')!
    expect(head.className).toMatch(/(^| )flex-col( |$)/)
    expect(head.className).toContain('sm:flex-row')
  })
})

describe('sentence diagrams', () => {
  it('tells a marked part of a word from a marked word', () => {
    expect(sentenceMarks([['산**이**', '커요.']])).toBe('part')
    expect(sentenceMarks([['**산이**', '**커요.**']])).toBeUndefined()
    expect(sentenceMarks([['산이', '커요.'], ['주**어**']])).toBeUndefined()
    expect(sentenceMarks(undefined)).toBeUndefined()
  })

  it('underlines the marked part only when the data marks part of a word', async () => {
    const diagram = (cells: string[]) => ({ blockId: 'd', kind: 'cue-table', appearance: 'sentence', payload: { headers: ['A', 'B'], rows: [{ lineId: 'r1', cells }, { lineId: 'r2', cells: ['subject', 'predicate'] }] } })
    const whole = await draw('beginner', diagram(['**산이**', '**커요.**']))
    expect(whole.querySelector('[data-kgiu-table="sentence"]')!.hasAttribute('data-sentence-marks')).toBe(false)
    cleanup()
    const part = await draw('beginner', diagram(['산**이**', '커요.']))
    expect(part.querySelector('[data-kgiu-table="sentence"]')!.getAttribute('data-sentence-marks')).toBe('part')
  })
})

describe('matching from the right column', () => {
  const match = {
    blockId: 'm', kind: 'exercise-match', exerciseVersion: 1,
    payload: {
      prompt: '연결하세요.',
      leftItems: [{ itemId: 'l1', label: '산' }, { itemId: 'l2', label: '강' }],
      rightOptions: [{ optionId: 'r1', label: '높다' }, { optionId: 'r2', label: '길다' }],
      pairs: [{ itemId: 'l1', optionId: 'r1' }, { itemId: 'l2', optionId: 'r2' }],
    },
  }
  const button = (el: Element, name: string) => within(el.querySelector<HTMLElement>('[data-kgiu-match]')!).getByRole('button', { name: new RegExp(name) })

  it('holds the choice, then pairs it with the item on the left', async () => {
    const host = makeHost()
    const el = await draw('intermediate', match, host)
    fireEvent.click(button(el, '길다'))
    expect(button(el, '길다').getAttribute('aria-pressed')).toBe('true')
    expect(host.onAnswerChange).not.toHaveBeenCalled()
    fireEvent.click(button(el, '강'))
    expect(host.onAnswerChange).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(vi.mocked(host.onAnswerChange).mock.calls[0])).toContain('"optionId":"r2"')
    expect(button(el, '길다').getAttribute('aria-pressed')).toBe('false')
  })

  it('lets go of the choice when it is pressed again', async () => {
    const host = makeHost()
    const el = await draw('intermediate', match, host)
    fireEvent.click(button(el, '길다'))
    fireEvent.click(button(el, '길다'))
    expect(button(el, '길다').getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(button(el, '강'))
    expect(host.onAnswerChange).not.toHaveBeenCalled()
  })
})
