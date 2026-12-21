import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  ebookBlockSchema,
  extractMediaAssetIds,
  gradeExerciseBlock,
  type EbookBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'

afterEach(cleanup)

type OrderBlock = Extract<EbookBlock, { kind: 'exercise-order' }>
type ChoiceBlock = Extract<EbookBlock, { kind: 'exercise-choice' }>
type WriteBlock = Extract<EbookBlock, { kind: 'exercise-write' }>

function pictureOrderBlock(): OrderBlock {
  return {
    kind: 'exercise-order',
    blockId: 'b3m-order',
    exerciseVersion: 1,
    payload: {
      prompt: '그림을 순서대로 고르십시오.',
      items: [
        {
          itemId: 'b3m-o1',
          tokens: [
            { optionId: 'b3m-t1', text: '①', assetId: 'asset-step-1' },
            { optionId: 'b3m-t2', text: '②', assetId: 'asset-step-2' },
            { optionId: 'b3m-t3', text: '③' },
          ],
          correctOrders: [['b3m-t2', 'b3m-t1', 'b3m-t3']],
        },
      ],
    },
  }
}

function bundleChoiceBlock(): ChoiceBlock {
  return {
    kind: 'exercise-choice',
    blockId: 'b3m-choice',
    exerciseVersion: 1,
    payload: {
      prompt: '알맞은 것을 고르십시오.',
      items: [
        {
          itemId: 'b3m-c1',
          options: [
            { optionId: 'b3m-a', label: '①', assetIds: ['asset-cup', 'asset-plate', 'asset-spoon'] },
            { optionId: 'b3m-b', label: '②', assetId: 'asset-bowl' },
          ],
          correctOptionIds: ['b3m-a'],
        },
      ],
    },
  }
}

function surfaceBlock(surface: string): WriteBlock {
  return {
    kind: 'exercise-write',
    blockId: `b3m-${surface}`,
    exerciseVersion: 1,
    payload: { prompt: '편지를 쓰십시오.', surface: surface as WriteBlock['payload']['surface'], items: [{ itemId: `b3m-${surface}-1` }] },
  }
}

function docOf(...blocks: EbookBlock[]): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-1',
    pages: [{ pageId: 'p-100', pageOrder: 1, pageLabel: '100', pageKind: 'reading', blocks }],
  }
}

function makeHost(): EbookRuntimeHost {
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
  }
}

describe('Book 3 picture tokens and options (G6)', () => {
  it('accepts picture tokens and multi-picture options, and refuses an option with both assetId and assetIds', () => {
    expect(ebookBlockSchema.safeParse(pictureOrderBlock()).success).toBe(true)
    expect(ebookBlockSchema.safeParse(bundleChoiceBlock()).success).toBe(true)
    const both = bundleChoiceBlock()
    both.payload.items![0]!.options[0]!.assetId = 'asset-extra'
    expect(ebookBlockSchema.safeParse(both).success).toBe(false)
    const single = bundleChoiceBlock()
    single.payload.items![0]!.options[0]!.assetIds = ['asset-cup']
    expect(ebookBlockSchema.safeParse(single).success).toBe(false)
    const flagged = bundleChoiceBlock()
    flagged.payload.items![0]!.options[0]!.flagCode = 'kr'
    expect(ebookBlockSchema.safeParse(flagged).success).toBe(false)
    const repeated = bundleChoiceBlock()
    repeated.payload.items![0]!.options[0]!.assetIds = ['asset-cup', 'ASSET-CUP']
    expect(ebookBlockSchema.safeParse(repeated).success).toBe(false)
    const crowded = bundleChoiceBlock()
    crowded.payload.items![0]!.options[0]!.assetIds = ['a-1', 'a-2', 'a-3', 'a-4', 'a-5']
    expect(ebookBlockSchema.safeParse(crowded).success).toBe(false)
  })

  it('lists token and multi-picture option assets for the media check', () => {
    const ids = extractMediaAssetIds(docOf(pictureOrderBlock(), bundleChoiceBlock()))
    expect(ids).toEqual(expect.arrayContaining(['asset-step-1', 'asset-step-2', 'asset-cup', 'asset-plate', 'asset-spoon', 'asset-bowl']))
  })

  it('marks an item unavailable when a token picture or a bundled option picture is missing', () => {
    const available = new Set(['asset-step-1', 'asset-cup', 'asset-plate', 'asset-bowl'])
    const order = gradeExerciseBlock(pictureOrderBlock(), {}, { availableMediaAssetIds: available })
    expect(order.items).toEqual([{ itemId: 'b3m-o1', status: 'unavailable_media' }])
    const choice = gradeExerciseBlock(bundleChoiceBlock(), {}, { availableMediaAssetIds: available })
    expect(choice.items).toEqual([{ itemId: 'b3m-c1', status: 'unavailable_media' }])
    const all = new Set([...available, 'asset-step-2', 'asset-spoon'])
    expect(gradeExerciseBlock(pictureOrderBlock(), {}, { availableMediaAssetIds: all }).items[0]!.status).toBe('unanswered')
    expect(gradeExerciseBlock(bundleChoiceBlock(), {}, { availableMediaAssetIds: all }).items[0]!.status).toBe('unanswered')
  })

  it('draws the picture inside a token and every picture of a bundled option', () => {
    const { container } = render(<EbookChapterRenderer document={docOf(pictureOrderBlock(), bundleChoiceBlock())} host={makeHost()} />)
    const srcs = [...container.querySelectorAll('img')].map((img) => img.getAttribute('src'))
    expect(srcs).toEqual(
      expect.arrayContaining([
        'https://media.example/asset-step-1.webp',
        'https://media.example/asset-step-2.webp',
        'https://media.example/asset-cup.webp',
        'https://media.example/asset-plate.webp',
        'https://media.example/asset-spoon.webp',
      ]),
    )
  })
})

describe('Book 3 write surfaces (G9)', () => {
  it('accepts email and letter-pad surfaces and marks the write area with them', () => {
    for (const surface of ['email', 'letter-pad']) expect(ebookBlockSchema.safeParse(surfaceBlock(surface)).success).toBe(true)
    const { container } = render(<EbookChapterRenderer document={docOf(surfaceBlock('email'), surfaceBlock('letter-pad'))} host={makeHost()} />)
    const surfaces = [...container.querySelectorAll('[data-write-surface]')].map((el) => el.getAttribute('data-write-surface'))
    expect(surfaces).toEqual(['email', 'letter-pad'])
  })
})
