import { cleanup, fireEvent, render } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { fallbackReadingKit, readingKitFor } from '../src/core/kit/reading/index.tsx'
import { EbookChapterRenderer, formatDefaultEbookMessage, type EbookHostMessageKey, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import type { EbookAnswerValue, EbookBlock, EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

function makeHost(extra: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-u16', chapterId: 'ch-u16', revisionId: 'rev-u16' },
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

type Saved = Record<string, { value: EbookAnswerValue; exerciseVersion: number; checked: boolean }>

/** A reader that keeps answers, so a question can be answered, checked and shown. */
async function read(level: string, block: unknown) {
  const volume = (await loadVolumeDefinition(`korean-grammar-in-use/${level}`))!
  const document = {
    schemaVersion: 1,
    templateKey: `korean-grammar-in-use/${level}`,
    pages: [{ pageId: 'p1', pageLabel: '1', blocks: [block as EbookBlock] }],
  } as unknown as EbookChapterDocument
  function Reader() {
    const [saved, setSaved] = useState<Saved>({})
    const host = makeHost({
      answers: saved,
      onAnswerChange: (ref: { blockId: string; itemId: string; exerciseVersion: number }, value: EbookAnswerValue) =>
        setSaved((old) => ({ ...old, [`${ref.blockId}:${ref.itemId}`]: { value, exerciseVersion: ref.exerciseVersion, checked: false } })),
      onCheckBlock: () => setSaved((old) => Object.fromEntries(Object.entries(old).map(([key, entry]) => [key, { ...entry, checked: true }]))),
    } as unknown as Partial<EbookRuntimeHost>)
    return <EbookChapterRenderer document={document} host={host} volume={volume} mode="reading" />
  }
  return render(<Reader />).container
}

const press = (root: Element, name: RegExp) => {
  const button = [...root.querySelectorAll('button')].find((b) => name.test(b.textContent ?? ''))
  if (button === undefined) throw new Error(`no button ${String(name)}`)
  fireEvent.click(button)
}
const marked = (root: Element) => [...root.querySelectorAll('[data-revealed-correct]')].map((n) => n.closest('button')?.textContent ?? '')

describe('reading mode grades the way the book does', () => {
  it('takes the behaviour of the book, and a book that locks keeps the plain reading kit', async () => {
    const volume = (await loadVolumeDefinition('korean-grammar-in-use/beginner'))!
    expect(readingKitFor(volume.kit).strategies.exerciseBehavior).toBe(volume.kit.strategies.exerciseBehavior)
    expect(readingKitFor(volume.kit).strategies.exerciseBehavior).not.toBe(fallbackReadingKit.strategies.exerciseBehavior)
    const locking = (await loadVolumeDefinition('topik/topik-2-recipe'))!
    expect(readingKitFor(locking.kit)).toBe(fallbackReadingKit)
  })

  it('leaves a wrong blank open, then shows its answer beside it', async () => {
    const el = await read('beginner', {
      blockId: 'fill', kind: 'exercise-fill', exerciseVersion: 1,
      payload: { prompt: '쓰세요.', items: [{ itemId: 'q1', segments: [{ kind: 'text', text: '산과 ' }, { kind: 'blank', blankId: 'b1', acceptedAnswers: ['바다'] }] }] },
    })
    fireEvent.change(el.querySelector('input')!, { target: { value: '강' } })
    press(el, /^Check/)
    expect(el.querySelector('input')?.disabled).toBe(false)
    expect(el.querySelector('[data-revealed-answer]')).toBeNull()
    press(el, /show answers/i)
    expect(el.querySelector('[data-revealed-answer="b1"]')?.textContent).toContain('바다')
  })

  it('marks the right option of a choice, a choice inside a sentence and a match', async () => {
    const choice = await read('intermediate', {
      blockId: 'pick', kind: 'exercise-choice', exerciseVersion: 1,
      payload: { prompt: '고르세요.', items: [{ itemId: 'q1', options: [{ optionId: 'o1', label: '바다에 가요' }, { optionId: 'o2', label: '산에 가요' }], correctOptionIds: ['o2'] }] },
    })
    press(choice, /바다에 가요/)
    press(choice, /^Check/)
    expect(marked(choice)).toEqual([])
    press(choice, /show answers/i)
    expect(marked(choice)).toEqual([expect.stringContaining('산에 가요')])
    cleanup()

    const inline = await read('intermediate', {
      blockId: 'fill', kind: 'exercise-fill', exerciseVersion: 1,
      payload: { prompt: '고르세요.', items: [{ itemId: 'q1', segments: [{ kind: 'text', text: '산 ' }, { kind: 'choice', choiceId: 'c1', options: [{ optionId: 'a', label: '이' }, { optionId: 'b', label: '을' }], correctOptionId: 'b' }] }] },
    })
    press(inline, /^이$/)
    press(inline, /^Check/)
    press(inline, /show answers/i)
    expect(marked(inline)).toEqual([expect.stringContaining('을')])
    cleanup()

    const match = await read('beginner', {
      blockId: 'm', kind: 'exercise-match', exerciseVersion: 1,
      payload: {
        prompt: '연결하세요.',
        leftItems: [{ itemId: 'l1', label: '산' }],
        rightOptions: [{ optionId: 'r1', label: '바다에서 놀아요' }, { optionId: 'r2', label: '나무가 많아요' }],
        pairs: [{ itemId: 'l1', optionId: 'r2' }],
      },
    })
    press(match, /바다에서 놀아요/)
    press(match, /^Check/)
    press(match, /show answers/i)
    expect(marked(match)).toEqual([expect.stringContaining('나무가 많아요')])
  })
})

describe('example sentences in a table', () => {
  it('ask for a readable column only when they are sentences', async () => {
    const line = (lineId: string, text: string, speaker?: string) => ({ lineId, text, speaker })
    const el = await read('intermediate', {
      blockId: 't', kind: 'cue-table',
      payload: {
        headers: ['', 'A', 'B', 'C'],
        rows: [{
          lineId: 'r1',
          cells: [
            { text: '', lines: [line('l1', '(1) 나무')] },
            { text: '', lines: [line('l2', '• 주말마다 친구하고 산에 올라가요.')] },
            { text: '', lines: [line('l3', '주말에 뭐 했어요? 산에 갔어요?', '가')] },
            { text: '', lines: [line('l4', '주말마다 친구하고 산에 올라가요.')] },
          ],
        }],
      },
    })
    const flags = [...el.querySelectorAll('tbody [data-cue-cell-stack]')].filter((n) => n.parentElement?.closest('[data-cue-cell-stack]') === null).map((n) => n.hasAttribute('data-cell-examples'))
    expect(flags).toEqual([false, true, true, false])
  })
})
