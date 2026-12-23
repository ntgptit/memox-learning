import { act, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { segmentText, type StoryBlock } from '../domain/story-blocks'

import type { ReaderBlocksProps } from './reader-blocks'
import { ReaderBlocks } from './reader-chapter-blocks'

vi.mock('../domain/story-blocks', async (importOriginal) => {
  const original = await importOriginal<typeof import('../domain/story-blocks')>()
  return { ...original, segmentText: vi.fn(original.segmentText) }
})

const PARAGRAPHS = 100

const blocks: StoryBlock[] = Array.from({ length: PARAGRAPHS }, (_, index) => ({
  id: `p${index + 1}`,
  kind: 'text',
  text: `word${index + 1} and more`,
  marks: [],
  translation: `dịch ${index + 1}`,
  terms: [{ id: `t${index + 1}`, start: 0, length: 4, source: 'manual', meaning: 'nghĩa', transcription: null, partOfSpeech: null, lemma: null }],
}))

function props(overrides: Partial<ReaderBlocksProps> = {}): ReaderBlocksProps {
  return {
    blocks,
    lang: 'en',
    translationLang: 'vi',
    translationsShown: false,
    shownParagraphs: new Set(),
    onToggleParagraph: () => undefined,
    counts: { p90: 3 },
    selectedId: null,
    highlightId: null,
    onOpenComments: () => undefined,
    activeTermId: null,
    savedTermIds: new Set(),
    floating: false,
    onTermOpenChange: () => undefined,
    termTitle: '',
    renderTerm: () => null,
    imageUrls: {},
    anchorOf,
    ...overrides,
  }
}

const anchorOf = (blockId: string) => `block-${blockId}`
const drawnTexts = () => vi.mocked(segmentText).mock.calls.map(([text]) => text)
const translationButtons = () => screen.queryAllByRole('button', { name: 'Bản dịch của đoạn này' })

function draw(initial: ReaderBlocksProps) {
  const view = renderWithIntl(<ReaderBlocks {...initial} />)
  vi.mocked(segmentText).mockClear()
  return (next: ReaderBlocksProps) => {
    vi.mocked(segmentText).mockClear()
    view.rerender(<ReaderBlocks {...next} />)
    return drawnTexts()
  }
}

describe('ReaderBlocks redraws only what changed', () => {
  it('draws no paragraph again when only the callbacks and equal sets are new, as on every scroll step', () => {
    const redraw = draw(props())
    expect(redraw(props({ shownParagraphs: new Set(), savedTermIds: new Set(), counts: { p90: 3 }, onOpenComments: vi.fn(), renderTerm: () => null }))).toEqual([])
  })

  it.each<[string, Partial<ReaderBlocksProps>]>([
    ['a shown translation', { shownParagraphs: new Set(['p50']) }],
    ['a comment count', { counts: { p50: 1, p90: 3 } }],
    ['the selected paragraph', { selectedId: 'p50' }],
    ['the highlighted paragraph', { highlightId: 'p50' }],
    ['a saved word', { savedTermIds: new Set(['t50']) }],
    ['the open word', { activeTermId: 't50' }],
  ])('draws the paragraph again, and not the whole chapter, for %s', (_, change) => {
    const drawn = draw(props())(props(change))
    expect(drawn).toContain('word50 and more')
    expect(drawn.length).toBeLessThan(PARAGRAPHS / 2)
  })

  it('draws everything again when the translations of the chapter are shown', () => {
    expect(draw(props())(props({ translationsShown: true }))).toHaveLength(PARAGRAPHS)
  })

  it('calls the callbacks of the last draw, also from a paragraph that was not drawn again', () => {
    const latest = vi.fn()
    const redraw = draw(props())
    redraw(props({ onToggleParagraph: latest }))
    translationButtons()[60]?.click()
    expect(latest).toHaveBeenCalledWith('p61')
  })
})

describe('ReaderBlocks far from the view', () => {
  const observers: { notify: (visible: Element) => void }[] = []

  beforeEach(() => {
    observers.length = 0
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        private readonly targets: Element[] = []
        constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
          observers.push({ notify: (visible) => this.targets.some((target) => target.contains(visible)) && callback([{ isIntersecting: true }]) })
        }
        observe(target: Element) {
          this.targets.push(target)
        }
        disconnect() {
          this.targets.length = 0
        }
      },
    )
  })
  afterEach(() => vi.unstubAllGlobals())

  it('keeps every text and anchor in the page and draws the controls once the paragraph comes near', () => {
    renderWithIntl(<ReaderBlocks {...props()} />)
    const far = document.getElementById('block-p80') as HTMLElement
    expect(document.querySelectorAll('[data-reading-text]')).toHaveLength(PARAGRAPHS)
    expect(far).toHaveTextContent('word80 and more')
    const before = translationButtons().length
    expect(before).toBeGreaterThan(0)
    expect(before).toBeLessThan(PARAGRAPHS / 2)
    expect(far.querySelector('[aria-pressed]')).toBeNull()

    act(() => observers.forEach((observer) => observer.notify(far)))
    expect(far.querySelector('[aria-pressed]')).not.toBeNull()
    expect(document.getElementById('block-p60')?.querySelector('[aria-pressed]')).toBeNull()
  })

  it('shows the comment count of a far paragraph at once', () => {
    renderWithIntl(<ReaderBlocks {...props()} />)
    expect(document.getElementById('block-p90')).toHaveTextContent('3')
  })
})
