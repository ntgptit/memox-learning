import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import type { EbookBlock, EbookChapterDocument } from '../src/core/schema/index.ts'

afterEach(cleanup)

const SOURCE_KEY = 'translationSource:b3r-write:b3r-w1'
const SOURCE_TEXT = 'Tôi là sinh viên năm nhất.'

function translateDoc(): EbookChapterDocument {
  const block: EbookBlock = {
    kind: 'exercise-write',
    blockId: 'b3r-write',
    exerciseVersion: 1,
    fallbackText: '다음 글을 한국어로 쓰세요.',
    payload: {
      prompt: '다음 글을 한국어로 쓰세요.',
      surface: 'translation',
      items: [{ itemId: 'b3r-w1', translationSource: { languageCode: 'vi' } }, { itemId: 'b3r-w2' }],
    },
  }
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-1',
    pages: [{ pageId: 'p-31', pageOrder: 1, pageLabel: '31', pageKind: 'writing', blocks: [block] }],
  }
}

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key) => key,
    controls: {
      Button: ({ children, onClick, disabled, ariaLabel, type = 'button' }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
          {children}
        </button>
      ),
      Input: () => null,
      Textarea: () => null,
    },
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
    translations: {},
    sourceTranslations: { vi: { [SOURCE_KEY]: SOURCE_TEXT } },
    ...overrides,
  }
}

function sourcePanels(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>('[data-translation-source]')]
}

describe('exercise-write translationSource rendering', () => {
  it('shows the source passage above the write area of the item that declares it', () => {
    const { container } = render(<EbookChapterRenderer document={translateDoc()} host={makeHost()} />)
    const panels = sourcePanels(container)
    expect(panels).toHaveLength(1)
    expect(panels[0]!.textContent).toContain(SOURCE_TEXT)
    expect(panels[0]!.getAttribute('lang')).toBe('vi')
  })

  it('describes the write area with the passage it asks to translate', () => {
    const { container } = render(<EbookChapterRenderer document={translateDoc()} host={makeHost()} />)
    const panel = sourcePanels(container)[0]!
    const describedBy = container.querySelector('textarea[aria-describedby]')?.getAttribute('aria-describedby')
    expect(describedBy).toBe(panel.id)
    expect(panel.id).not.toBe('')
  })

  it('still shows the source when translations are switched off', () => {
    const { container } = render(<EbookChapterRenderer document={translateDoc()} host={makeHost({ showTranslation: false })} />)
    expect(sourcePanels(container)[0]!.textContent).toContain(SOURCE_TEXT)
  })

  it('reads the source language, not the language the reader picked', () => {
    const host = makeHost({ translationLang: 'en', translations: { [SOURCE_KEY]: 'I am a first-year student.' } })
    const { container } = render(<EbookChapterRenderer document={translateDoc()} host={host} />)
    expect(sourcePanels(container)[0]!.textContent).toContain(SOURCE_TEXT)
    expect(container.textContent).not.toContain('I am a first-year student.')
  })

  it('shows a missing-source notice instead of an empty exercise', () => {
    const { container } = render(<EbookChapterRenderer document={translateDoc()} host={makeHost({ sourceTranslations: {} })} />)
    const panel = sourcePanels(container)[0]!
    expect(panel.getAttribute('data-translation-source')).toBe('missing')
    expect(panel.textContent).toContain('ebook.exercise.translationSourceMissing')
  })
})
