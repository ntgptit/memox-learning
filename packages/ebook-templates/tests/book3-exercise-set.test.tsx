import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  collectEbookDocumentIds,
  diffExerciseSemantics,
  ebookBlockSchema,
  ebookChapterDocumentSchema,
  extractGradableItems,
  extractMediaAssetIds,
  extractTranslationKeys,
  findDuplicateItemIndexIssues,
  gradeExerciseBlock,
  migrateEbookDocument,
  parseTranslationKey,
  translationKey,
  type EbookBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'

afterEach(cleanup)

type SetBlock = Extract<EbookBlock, { kind: 'exercise-set' }>

function oxItem(itemId: string, prompt: string) {
  return {
    itemId,
    prompt,
    options: [
      { optionId: `${itemId}-o`, label: 'O' },
      { optionId: `${itemId}-x`, label: 'X' },
    ],
    correctOptionIds: [`${itemId}-o`],
  }
}

function listeningSet(): SetBlock {
  return {
    kind: 'exercise-set',
    blockId: 's3',
    exerciseVersion: 1,
    payload: {
      prompt: '듣고 물음에 답하세요.',
      audioCue: { cueId: 's3-cue', trackKey: 'cd3-track-01', assetId: null, label: 'TRACK 01' },
      assetId: 'set-scene',
      parts: [
        {
          partId: 'p1',
          kind: 'exercise-choice',
          prompt: '맞으면 O, 틀리면 X 하세요.',
          payload: { items: [oxItem('s3-c1', '첫째 문장'), oxItem('s3-c2', '둘째 문장')] },
        },
        {
          partId: 'p2',
          kind: 'exercise-fill',
          prompt: '빈칸에 쓰세요.',
          payload: {
            items: [
              {
                itemId: 's3-f1',
                segments: [
                  { kind: 'text', text: '학교' },
                  { kind: 'blank', blankId: 's3-f1-b', acceptedAnswers: ['에서'] },
                  { kind: 'text', text: ' 공부해요.' },
                ],
              },
            ],
          },
        },
      ],
    },
  }
}

function threeColumnSet(): SetBlock {
  return {
    kind: 'exercise-set',
    blockId: 's3-cols',
    exerciseVersion: 1,
    payload: {
      prompt: '이름, 직업, 장소를 연결하세요.',
      parts: [
        {
          partId: 'name-job',
          kind: 'exercise-match',
          payload: {
            leftItems: [
              { itemId: 'nj-1', label: '민수' },
              { itemId: 'nj-2', label: '지영' },
            ],
            rightOptions: [
              { optionId: 'nj-a', label: '의사' },
              { optionId: 'nj-b', label: '교사' },
            ],
            pairs: [
              { itemId: 'nj-1', optionId: 'nj-b' },
              { itemId: 'nj-2', optionId: 'nj-a' },
            ],
          },
        },
        {
          partId: 'job-place',
          kind: 'exercise-match',
          payload: {
            leftItems: [
              { itemId: 'jp-1', label: '의사' },
              { itemId: 'jp-2', label: '교사' },
            ],
            rightOptions: [
              { optionId: 'jp-a', label: '학교' },
              { optionId: 'jp-b', label: '병원' },
            ],
            pairs: [
              { itemId: 'jp-1', optionId: 'jp-b' },
              { itemId: 'jp-2', optionId: 'jp-a' },
            ],
          },
        },
      ],
    },
  }
}

function docOf(...blocks: EbookBlock[]): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-1',
    pages: [{ pageId: 'p-40', pageOrder: 1, pageLabel: '40', pageKind: 'exercise', blocks }],
  }
}

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key) => key,
    controls: {
      Button: ({ children, onClick, disabled, ariaDisabled, dataAction, ariaLabel, type = 'button' }) => (
        <button
          type={type}
          onClick={ariaDisabled ? undefined : onClick}
          disabled={disabled}
          aria-disabled={ariaDisabled || undefined}
          data-action={dataAction}
          aria-label={ariaLabel}
        >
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
    ...overrides,
  }
}

const allMedia = { availableMediaAssetIds: new Set(['set-scene']), availableTrackKeys: new Set(['cd3-track-01']) }

describe('Book 3 exercise-set: schema', () => {
  it('accepts a shared stem with parts of different kinds and a chapter that holds it', () => {
    expect(ebookBlockSchema.safeParse(listeningSet()).success).toBe(true)
    expect(ebookBlockSchema.safeParse(threeColumnSet()).success).toBe(true)
    expect(ebookChapterDocumentSchema.safeParse(docOf(listeningSet(), threeColumnSet())).success).toBe(true)
  })

  it('turns a set into a placeholder when a part has a kind this client does not know', () => {
    const future = listeningSet() as unknown as { payload: { parts: Array<Record<string, unknown>> } }
    future.payload.parts[1] = { partId: 'p2', kind: 'exercise-future', payload: { items: [] } }
    const migrated = migrateEbookDocument(docOf(future as unknown as EbookBlock, threeColumnSet()), { tolerateUnknownBlocks: true })
    if (!migrated.ok) throw new Error('migration failed')
    expect(migrated.document.pages[0]!.blocks.map((block) => block.kind)).toEqual(['custom', 'exercise-set'])
  })

  it('refuses a single part, a repeated or colon partId, audio or a picture inside a part, a prompt inside a table part and alt without a picture', () => {
    const single = listeningSet()
    single.payload.parts = [single.payload.parts[0]!]
    expect(ebookBlockSchema.safeParse(single).success).toBe(false)

    const repeated = listeningSet()
    repeated.payload.parts[1]!.partId = 'p1'
    expect(ebookBlockSchema.safeParse(repeated).success).toBe(false)

    const colon = listeningSet()
    colon.payload.parts[0]!.partId = 'p:1'
    expect(ebookBlockSchema.safeParse(colon).success).toBe(false)

    const partAudio = listeningSet() as unknown as { payload: { parts: Array<{ payload: Record<string, unknown> }> } }
    partAudio.payload.parts[0]!.payload.audioCue = { cueId: 's3-cue-2', trackKey: 'cd3-track-02' }
    expect(ebookBlockSchema.safeParse(partAudio).success).toBe(false)

    const partPicture = listeningSet() as unknown as { payload: { parts: Array<{ payload: Record<string, unknown> }> } }
    partPicture.payload.parts[0]!.payload.assetId = 'other-scene'
    expect(ebookBlockSchema.safeParse(partPicture).success).toBe(false)

    const itemAudio = listeningSet() as unknown as { payload: { parts: Array<{ payload: { items: Array<Record<string, unknown>> } }> } }
    itemAudio.payload.parts[0]!.payload.items[0]!.audioCue = { cueId: 's3-cue-3', trackKey: 'cd3-track-03' }
    expect(ebookBlockSchema.safeParse(itemAudio).success).toBe(false)

    const table = listeningSet() as unknown as { payload: { parts: Array<Record<string, unknown>> } }
    table.payload.parts[1] = {
      partId: 'p2',
      kind: 'exercise-table',
      payload: { prompt: '표를 보세요.', headers: ['가'], rows: [{ rowId: 's3-r1', cells: [{ kind: 'static', text: '가' }] }] },
    }
    expect(ebookBlockSchema.safeParse(table).success).toBe(false)

    const badPair = threeColumnSet()
    const matchPart = badPair.payload.parts[0]!
    if (matchPart.kind !== 'exercise-match') throw new Error('fixture')
    matchPart.payload.pairs[0]!.optionId = 'nj-missing'
    expect(ebookBlockSchema.safeParse(badPair).success).toBe(false)

    const altOnly = listeningSet()
    delete altOnly.payload.assetId
    altOnly.payload.alt = '교실 그림'
    expect(ebookBlockSchema.safeParse(altOnly).success).toBe(false)
  })

  it('refuses a translation write part and an item id repeated across parts of the chapter', () => {
    const translationPart = listeningSet() as unknown as { payload: { parts: Array<Record<string, unknown>> } }
    translationPart.payload.parts[1] = {
      partId: 'p2',
      kind: 'exercise-write',
      payload: { surface: 'translation', items: [{ itemId: 's3-w1', translationSource: '학교에 가요.' }] },
    }
    expect(ebookBlockSchema.safeParse(translationPart).success).toBe(false)

    const repeated = listeningSet()
    const choicePart = repeated.payload.parts[0]!
    if (choicePart.kind !== 'exercise-choice') throw new Error('fixture')
    choicePart.payload.items[1]!.itemId = 's3-f1'
    expect(ebookChapterDocumentSchema.safeParse(docOf(repeated)).success).toBe(false)
  })
})

describe('Book 3 exercise-set: grading, media, ids and keys', () => {
  it('grades the items of every part together', () => {
    const grade = gradeExerciseBlock(
      listeningSet(),
      {
        's3-c1': { kind: 'choice', optionIds: ['s3-c1-o'] },
        's3-c2': { kind: 'choice', optionIds: ['s3-c2-o'] },
        's3-f1-b': { kind: 'text', value: '에' },
      },
      allMedia,
    )
    expect(grade.items.map((item) => [item.itemId, item.status])).toEqual([
      ['s3-c1', 'correct'],
      ['s3-c2', 'correct'],
      ['s3-f1-b', 'incorrect'],
    ])
    expect([grade.correctCount, grade.gradableCount]).toEqual([2, 3])
    expect(extractGradableItems(listeningSet()).map((item) => item.itemId)).toEqual(['s3-c1', 's3-c2', 's3-f1-b'])
  })

  it('marks every item unavailable when the shared track or picture is missing', () => {
    const noTrack = gradeExerciseBlock(listeningSet(), {}, { ...allMedia, availableTrackKeys: new Set() })
    expect(noTrack.items.every((item) => item.status === 'unavailable_media')).toBe(true)
    const noPicture = gradeExerciseBlock(listeningSet(), {}, { ...allMedia, availableMediaAssetIds: new Set() })
    expect(noPicture.unavailableMediaCount).toBe(3)
  })

  it('lists the shared picture, the item and option ids of every part and the part prompt keys', () => {
    const doc = docOf(listeningSet())
    expect(extractMediaAssetIds(doc)).toContain('set-scene')
    expect([...collectEbookDocumentIds(doc)]).toEqual(
      expect.arrayContaining(['s3-c1', 's3-c2', 's3-f1', 's3-f1-b', 's3-c1-o', 's3-c2-x']),
    )
    const keys = extractTranslationKeys(doc)
    expect(keys).toEqual(
      expect.arrayContaining([
        translationKey.prompt('s3'),
        translationKey.alt('s3'),
        translationKey.partPrompt('s3', 'p1'),
        translationKey.partPrompt('s3', 'p2'),
        translationKey.itemPrompt('s3', 's3-c1'),
      ]),
    )
    expect(parseTranslationKey('partPrompt:s3:p1')).toEqual({ scope: 'partPrompt', id: 's3:p1' })
    expect(parseTranslationKey('partPrompt:s3')).toBeNull()
  })

  it('flags a hand-written number in a part prompt and in an item of a part', () => {
    const numbered = listeningSet()
    numbered.payload.parts[0]!.prompt = '(1) 맞으면 O, 틀리면 X 하세요.'
    const choicePart = numbered.payload.parts[0]!
    if (choicePart.kind !== 'exercise-choice') throw new Error('fixture')
    choicePart.payload.items[1]!.prompt = '2. 둘째 문장'
    const paths = findDuplicateItemIndexIssues(docOf(numbered)).map((issue) => issue.path)
    expect(paths).toEqual(
      expect.arrayContaining([
        expect.stringContaining('payload.parts[0].prompt'),
        expect.stringContaining('payload.parts[0].payload.items[1]'),
      ]),
    )
  })
})

describe('Book 3 exercise-set: semantic fingerprints', () => {
  it('asks for a new version when the shared stem, the part order or a part kind changes', () => {
    const before = docOf(listeningSet())

    const restem = docOf(listeningSet())
    ;(restem.pages[0]!.blocks[0] as SetBlock).payload.assetId = 'set-other'
    expect(diffExerciseSemantics(before, restem).map((v) => v.itemId).sort()).toEqual(['s3-c1', 's3-c2', 's3-f1-b'])

    const retrack = docOf(listeningSet())
    ;(retrack.pages[0]!.blocks[0] as SetBlock).payload.audioCue!.trackKey = 'cd3-track-09'
    expect(diffExerciseSemantics(before, retrack).length).toBeGreaterThan(0)

    const reordered = docOf(listeningSet())
    const parts = (reordered.pages[0]!.blocks[0] as SetBlock).payload.parts
    parts.reverse()
    expect(diffExerciseSemantics(before, reordered).length).toBeGreaterThan(0)
  })

  it('keeps the version when only the set prompt or a part prompt is reworded', () => {
    const before = docOf(listeningSet())
    const reworded = docOf(listeningSet())
    const block = reworded.pages[0]!.blocks[0] as SetBlock
    block.payload.prompt = '잘 듣고 답하세요.'
    block.payload.parts[1]!.prompt = '알맞은 말을 쓰세요.'
    expect(diffExerciseSemantics(before, reworded)).toEqual([])
  })
})

describe('Book 3 exercise-set: renderer', () => {
  it('draws one stem, numbered parts with their prompts and a single check for the whole set', () => {
    const onCheckBlock = vi.fn()
    const host = makeHost({
      onCheckBlock,
      answers: { 's3:s3-c1': { value: { kind: 'choice', optionIds: ['s3-c1-o'] }, exerciseVersion: 1, checked: false } },
      translations: { [translationKey.partPrompt('s3', 'p2')]: 'Điền vào chỗ trống.' },
    })
    const { container, getAllByText } = render(<EbookChapterRenderer document={docOf(listeningSet())} host={host} />)
    const set = container.querySelector('[data-exercise-set="s3"]')!
    expect(set.querySelectorAll('[data-exercise-set-picture]')).toHaveLength(1)
    expect(set.querySelector('[data-exercise-set-picture]')?.getAttribute('alt')).toBe('ebook.exercise.setPicture')
    const parts = [...set.querySelectorAll('[data-exercise-part]')]
    expect(parts.map((part) => part.getAttribute('role'))).toEqual(['group', 'group'])
    const labels = parts.map((part) => document.getElementById((part.getAttribute('aria-labelledby') ?? '').split(' ')[0] ?? '')?.textContent)
    expect(labels).toEqual(['1', '2'])
    expect(parts[1]!.textContent).toContain('Điền vào chỗ trống.')
    expect(set.querySelectorAll('[data-exercise-footer]')).toHaveLength(1)
    expect(getAllByText('ebook.exercise.check')).toHaveLength(1)
    fireEvent.click(getAllByText('ebook.exercise.check')[0]!)
    expect(onCheckBlock).toHaveBeenCalledWith({ blockId: 's3', exerciseVersion: 1 })
  })

  it('numbers items only in a part with more than one item and labels answers with the part number', () => {
    const { container } = render(<EbookChapterRenderer document={docOf(listeningSet())} host={makeHost()} />)
    const [choicePart, fillPart] = [...container.querySelectorAll('[data-exercise-part]')]
    expect(choicePart!.querySelectorAll('[data-numbered-row]')).toHaveLength(2)
    expect(choicePart!.textContent).toContain('①첫째 문장')
    expect(choicePart!.textContent).toContain('②둘째 문장')
    expect(fillPart!.textContent).not.toMatch(/[①②]/)
    const input = fillPart!.querySelector('input')
    expect(input?.getAttribute('aria-label')).toContain('듣고 물음에 답하세요. (2)')
  })

  it('shows the score of the whole set once checked and uses the translated picture text', () => {
    const host = makeHost({
      answers: {
        's3:s3-c1': { value: { kind: 'choice', optionIds: ['s3-c1-o'] }, exerciseVersion: 1, checked: true },
        's3:s3-c2': { value: { kind: 'choice', optionIds: ['s3-c2-x'] }, exerciseVersion: 1, checked: true },
      },
      translations: { [translationKey.alt('s3')]: 'Tranh lớp học' },
      t: (key, values) => (values ? `${key}:${JSON.stringify(values)}` : key),
    })
    const { container } = render(
      <EbookChapterRenderer document={docOf(listeningSet())} host={host} availableMediaAssetIds={allMedia.availableMediaAssetIds} availableTrackKeys={allMedia.availableTrackKeys} />,
    )
    expect(container.querySelector('[data-exercise-set-picture]')?.getAttribute('alt')).toBe('Tranh lớp học')
    expect(container.textContent).toContain('ebook.exercise.score:{"correct":1,"total":3}')
  })

  it('keeps Check off and shows no score when only a write part is answered', () => {
    const block = listeningSet() as unknown as { payload: { parts: Array<Record<string, unknown>> } }
    block.payload.parts[1] = { partId: 'p2', kind: 'exercise-write', prompt: '써 보세요.', payload: { items: [{ itemId: 's3-w1' }] } }
    const set = block as unknown as SetBlock
    expect(ebookBlockSchema.safeParse(set).success).toBe(true)
    const host = makeHost({
      answers: { 's3:s3-w1': { value: { kind: 'text', value: '제 생각에는 좋아요.' }, exerciseVersion: 1, checked: true } },
      t: (key, values) => (values ? `${key}:${JSON.stringify(values)}` : key),
    })
    const { container, getByText } = render(<EbookChapterRenderer document={docOf(set)} host={host} />)
    expect((getByText('ebook.exercise.check') as HTMLButtonElement).getAttribute('aria-disabled')).toBe('true')
    expect(container.textContent).not.toContain('ebook.exercise.score')
    expect(container.textContent).not.toContain('ebook.grade.draft')
    const writePart = container.querySelector('[data-exercise-part="p2"]')!
    const names = (writePart.getAttribute('aria-labelledby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent)
    expect(names).toEqual(['2', '써 보세요.'])
  })

  it('keeps set ids apart from a plain block whose id looks like set id plus part id', () => {
    const plain = { kind: 'exercise-choice', blockId: 's3-cols-name-job', exerciseVersion: 1, payload: { items: [oxItem('pl-c1', '문장')] } } as EbookBlock
    const { container } = render(<EbookChapterRenderer document={docOf(threeColumnSet(), plain)} host={makeHost()} />)
    const ids = [...container.querySelectorAll('[id]')].map((el) => el.id)
    expect(ids.length).toBeGreaterThan(0)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.every((id) => !id.startsWith('s3-cols-name-job') || !id.includes('~'))).toBe(true)
  })

  it('labels a write answer in a part with the set prompt and the part number', () => {
    const block = listeningSet() as unknown as { payload: { parts: Array<Record<string, unknown>> } }
    block.payload.parts[1] = { partId: 'p2', kind: 'exercise-write', payload: { items: [{ itemId: 's3-w1' }] } }
    const { container } = render(<EbookChapterRenderer document={docOf(block as unknown as SetBlock)} host={makeHost()} />)
    expect(container.querySelector('[data-exercise-part="p2"] textarea, [data-exercise-part="p2"] [aria-label]')?.getAttribute('aria-label')).toBe(
      '듣고 물음에 답하세요. (2) #1',
    )
  })

  it('renders three columns as two match parts with their own ids', () => {
    const grade = gradeExerciseBlock(threeColumnSet(), {
      'nj-1': { kind: 'match', optionId: 'nj-b' },
      'jp-1': { kind: 'match', optionId: 'jp-a' },
    })
    expect(grade.items.map((item) => [item.itemId, item.status])).toEqual([
      ['nj-1', 'correct'],
      ['nj-2', 'unanswered'],
      ['jp-1', 'incorrect'],
      ['jp-2', 'unanswered'],
    ])
    const { container } = render(<EbookChapterRenderer document={docOf(threeColumnSet())} host={makeHost()} />)
    expect(container.querySelectorAll('[data-exercise-part]')).toHaveLength(2)
    const ids = [...container.querySelectorAll('[id]')].map((el) => el.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
