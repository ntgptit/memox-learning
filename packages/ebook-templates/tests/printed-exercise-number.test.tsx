import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, formatDefaultEbookMessage, type EbookHostMessageKey, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  collectPageMaterialBlocks,
  ebookChapterDocumentSchema,
  gradeExerciseBlock,
  type EbookBlock,
  type EbookChapterDocument,
  type EbookExerciseBlock,
} from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled, type = 'button', ariaLabel }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
          {children}
        </button>
      ),
      Input: ({ value, onChange, ariaLabel }) => <input value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />,
      Textarea: ({ value, onChange, ariaLabel }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />,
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
    translationLang: 'vi',
    translations: {},
    ...overrides,
  }
}

function docOf(blocks: unknown[], templateKey = 'korean-general/book-4'): EbookChapterDocument {
  return ebookChapterDocumentSchema.parse({
    schemaVersion: 1,
    templateKey,
    pages: [{ pageId: 'p1', pageOrder: 1, pageLabel: '1', pageKind: 'practice', blocks }],
  })
}

async function draw(blocks: unknown[], overrides: Partial<EbookRuntimeHost> = {}, mode: 'crafted' | 'reading' = 'crafted') {
  const volume = await loadVolumeDefinition('korean-general/book-4')
  return render(<EbookChapterRenderer document={docOf(blocks)} volume={volume} host={makeHost(overrides)} mode={mode} />)
}

const choice = (itemId: string, prompt: string) => ({
  itemId,
  prompt,
  options: [
    { optionId: `${itemId}-1`, label: 'O' },
    { optionId: `${itemId}-2`, label: 'X' },
  ],
  correctOptionIds: [`${itemId}-1`],
})

const passage = { blockId: 'text', kind: 'reading-passage', payload: { paragraphs: [{ lineId: 'text-1', text: 'PASSAGE' }] } }

const questionSet = {
  blockId: 'set',
  kind: 'exercise-set',
  exerciseVersion: 1,
  exerciseNumber: '3',
  payload: {
    prompt: 'READ AND ANSWER',
    materialBlockIds: ['text'],
    parts: [
      { partId: 'a', kind: 'exercise-choice', prompt: 'FIRST', payload: { items: [choice('a-1', 'ONE')] } },
      { partId: 'b', kind: 'exercise-choice', prompt: 'SECOND', payload: { items: [choice('b-1', 'TWO')] } },
    ],
  },
}

describe('printed number of an exercise', () => {
  it.each(['crafted', 'reading'] as const)('draws the number beside the prompt in %s mode', async (mode) => {
    const { container } = await draw(
      [{ blockId: 'ex', kind: 'exercise-choice', exerciseVersion: 1, exerciseNumber: '2', payload: { prompt: 'PICK', items: [choice('i1', 'ONE'), choice('i2', 'TWO')] } }],
      {},
      mode,
    )
    expect(container.querySelector('[data-exercise-number]')?.textContent).toBe('2')
    expect(container.textContent).toMatch(/2PICK/)
    expect(container.textContent).toMatch(/1\)?ONE.*2\)?TWO/)
  })

  it('does not number the only question of a numbered exercise', async () => {
    const one = { blockId: 'ex', kind: 'exercise-choice', exerciseVersion: 1, payload: { prompt: 'PICK', items: [choice('i1', 'ONE')] } }
    const plain = await draw([one])
    expect(plain.container.textContent).toContain('(1)')
    cleanup()
    const numbered = await draw([{ ...one, exerciseNumber: '2' }])
    expect(numbered.container.textContent).not.toContain('(1)')
  })

  it('keeps the label the book prints on the only question', async () => {
    const { container } = await draw([
      { blockId: 'ex', kind: 'exercise-choice', exerciseVersion: 1, exerciseNumber: '2', payload: { prompt: 'PICK', items: [{ ...choice('i1', 'ONE'), sourceLabel: '(1)' }] } },
    ])
    expect(container.textContent).toContain('(1)')
  })

  it('does not number the paragraphs of a running text', async () => {
    const para = (id: string) => ({ itemId: id, segments: [{ kind: 'text', text: `${id} ` }, { kind: 'blank', blankId: `${id}-b`, acceptedAnswers: ['x'] }] })
    const fill = { blockId: 'ex', kind: 'exercise-fill', exerciseVersion: 1, payload: { prompt: 'COMPLETE', items: [para('one'), para('two')] } }
    const plain = await draw([fill])
    expect(plain.container.textContent).toContain('(2)')
    cleanup()
    const running = await draw([{ ...fill, payload: { ...fill.payload, itemNumbers: 'none' } }])
    expect(running.container.textContent).not.toMatch(/\([12]\)/)
  })

  it('draws the prompt of an exercise split over two pages as a numbered heading and hides the repeated prompt', async () => {
    const { container } = await draw([
      { blockId: 'head', kind: 'section-heading', appearance: 'exercise-number', payload: { title: 'READ', level: 3, badge: '2' } },
      { blockId: 'ex', kind: 'exercise-choice', exerciseVersion: 1, payload: { prompt: 'READ', continuedPrompt: true, items: [choice('i1', 'ONE')] } },
    ])
    expect(container.querySelector('h3')?.textContent).toBe('READ')
    expect(container.querySelector('[data-exercise-number]')?.textContent).toBe('2')
    expect(container.querySelector('[data-continued-prompt="hidden"]')?.className).toBe('sr-only')
  })

  it('keeps the arrow of a level 3 heading that does not ask for a number, as books 5 and 6 publish it', async () => {
    const volume = await loadVolumeDefinition('korean-general/book-5')
    const head = { blockId: 'head', kind: 'section-heading', payload: { title: 'READ', level: 3, badge: '2' } }
    const { container } = render(<EbookChapterRenderer document={docOf([head], 'korean-general/book-5')} volume={volume} host={makeHost()} mode="crafted" />)
    expect(container.querySelector('[data-exercise-number]')).toBeNull()
    expect(container.textContent).toContain('▶')
  })

  it('numbers a drill as well', async () => {
    const { container } = await draw([
      { blockId: 'drill', kind: 'speaking-drill', exerciseNumber: '1', payload: { prompt: 'TALK', modelLines: [{ lineId: 'm1', text: 'HELLO' }] } },
    ])
    expect(container.querySelector('[data-exercise-number]')?.textContent).toBe('1')
  })
})

describe('material of an exercise set and an exercise table', () => {
  it('draws the passage once, between the prompt and the first question', async () => {
    const { container } = await draw([passage, questionSet])
    const text = container.textContent ?? ''
    expect(text.split('PASSAGE')).toHaveLength(2)
    expect(text.indexOf('READ AND ANSWER')).toBeLessThan(text.indexOf('PASSAGE'))
    expect(text.indexOf('PASSAGE')).toBeLessThan(text.indexOf('FIRST'))
  })

  it('draws the example under the prompt of a table', async () => {
    const { container } = await draw([
      { blockId: 'model', kind: 'example-box', payload: { lines: [{ lineId: 'model-1', text: 'EXAMPLE' }] } },
      {
        blockId: 'table',
        kind: 'exercise-table',
        exerciseVersion: 1,
        payload: { prompt: 'FILL IN', materialBlockIds: ['model'], headers: ['HEAD'], rows: [{ rowId: 'r1', cells: [{ kind: 'input', itemId: 'c1', acceptedAnswers: ['x'] }] }] },
      },
    ])
    const text = container.textContent ?? ''
    expect(text.split('EXAMPLE')).toHaveLength(2)
    expect(text.indexOf('FILL IN')).toBeLessThan(text.indexOf('EXAMPLE'))
    expect(text.indexOf('EXAMPLE')).toBeLessThan(text.indexOf('HEAD'))
  })

  it('cannot grade a set whose material picture is missing', () => {
    const picture = { blockId: 'text', kind: 'illustration', payload: { assetId: 'img-1', alt: 'PICTURE' } }
    const [page] = docOf([picture, questionSet]).pages
    const set = page?.blocks.find((block: EbookBlock) => block.blockId === 'set') as EbookExerciseBlock
    const materialBlocksById = collectPageMaterialBlocks(page!)
    const grade = gradeExerciseBlock(set, {}, { availableMediaAssetIds: new Set<string>(), materialBlocksById })
    expect(grade.items.map((item) => item.status)).toEqual(['unavailable_media', 'unavailable_media'])
  })

  it('rejects material that is not right before the set', () => {
    expect(() => docOf([passage, { blockId: 'h', kind: 'section-heading', payload: { title: 'T', level: 2 } }, questionSet])).toThrow(/immediately before/)
  })
})

describe('translation of a line that is only a gap', () => {
  const dialogue = {
    blockId: 'fill',
    kind: 'exercise-fill',
    exerciseVersion: 1,
    payload: {
      items: [
        {
          itemId: 'i1',
          lines: [
            { lineId: 'l1', speaker: 'A', segments: [{ kind: 'text', text: 'QUESTION' }] },
            { lineId: 'l2', speaker: 'B', segments: [{ kind: 'blank', blankId: 'b1', acceptedAnswers: ['x'] }, { kind: 'text', text: '.' }] },
          ],
        },
      ],
    },
  }

  it('is not drawn, while a translated sentence is', async () => {
    const { container } = await draw([dialogue], { translations: { 'line:l1': 'CÂU HỎI', 'line:l2': '…' } })
    expect(container.textContent).toContain('CÂU HỎI')
    expect(container.textContent).not.toContain('…')
  })
})
