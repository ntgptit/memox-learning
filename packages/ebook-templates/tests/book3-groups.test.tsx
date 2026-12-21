import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { computeItemLabels, computeItemNumbers } from '../src/core/blocks/exercise-groups.tsx'
import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'
import {
  checkNoReusedDeletedIds,
  collectEbookDocumentIds,
  diffExerciseSemantics,
  ebookBlockSchema,
  ebookChapterDocumentSchema,
  exerciseBlockGroups,
  exerciseBlockItems,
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

type FillBlock = Extract<EbookBlock, { kind: 'exercise-fill' }>
type ChoiceBlock = Extract<EbookBlock, { kind: 'exercise-choice' }>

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

function groupedChoiceBlock(): ChoiceBlock {
  return {
    kind: 'exercise-choice',
    blockId: 'b3g-choice',
    exerciseVersion: 1,
    payload: {
      prompt: '글을 읽고 맞으면 O, 틀리면 X 하십시오.',
      groups: [
        { groupId: 'g1', prompt: '첫째 글입니다.', items: [oxItem('b3g-c1', '첫째 문장'), oxItem('b3g-c2', '둘째 문장')] },
        { groupId: 'g2', prompt: '둘째 글입니다.', assetId: 'asset-scene', items: [oxItem('b3g-c3', '셋째 문장')] },
      ],
    },
  }
}

function choiceSentence() {
  return {
    itemId: 'b3g-f1',
    segments: [
      { kind: 'text' as const, text: '저는 학교' },
      {
        kind: 'choice' as const,
        choiceId: 'b3g-f1-c',
        options: [
          { optionId: 'b3g-f1-a', label: '에' },
          { optionId: 'b3g-f1-b', label: '에서' },
        ],
        correctOptionId: 'b3g-f1-b',
      },
      { kind: 'text' as const, text: '. 공부해요' },
    ],
  }
}

function blankSentence() {
  return {
    itemId: 'b3g-f2',
    segments: [
      { kind: 'text' as const, text: '집' },
      { kind: 'blank' as const, blankId: 'b3g-f2-b', acceptedAnswers: ['에'] },
      { kind: 'text' as const, text: ' 가요.' },
    ],
  }
}

function choiceSegmentFillBlock(): FillBlock {
  return {
    kind: 'exercise-fill',
    blockId: 'b3g-fill',
    exerciseVersion: 1,
    payload: {
      groups: [
        { groupId: 'g1', prompt: '대화를 듣고 고르십시오.', items: [choiceSentence()] },
        { groupId: 'g2', assetId: 'asset-map', items: [blankSentence()] },
      ],
    },
  }
}

function plainFillBlock(): FillBlock {
  return { kind: 'exercise-fill', blockId: 'b3g-plain', exerciseVersion: 1, payload: { items: [choiceSentence()] } }
}

function docOf(...blocks: EbookBlock[]): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-1',
    pages: [{ pageId: 'p-27', pageOrder: 1, pageLabel: '27', pageKind: 'exercise', blocks }],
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

describe('Book 3 item groups (G5): schema', () => {
  it('accepts grouped choice and fill blocks, with the items inside the groups', () => {
    expect(ebookBlockSchema.safeParse(groupedChoiceBlock()).success).toBe(true)
    expect(ebookBlockSchema.safeParse(choiceSegmentFillBlock()).success).toBe(true)
    expect(ebookChapterDocumentSchema.safeParse(docOf(groupedChoiceBlock(), choiceSegmentFillBlock())).success).toBe(true)
    const block = groupedChoiceBlock()
    expect(exerciseBlockItems(block.payload).map((item) => item.itemId)).toEqual(['b3g-c1', 'b3g-c2', 'b3g-c3'])
    expect(exerciseBlockGroups(block.payload)?.map((group) => group.itemIds)).toEqual([['b3g-c1', 'b3g-c2'], ['b3g-c3']])
  })

  it('turns a grouped block into a placeholder for an app that does not know groups', () => {
    const stripped = (block: ChoiceBlock | FillBlock) => {
      const { groups: _groups, ...payload } = block.payload
      return { ...block, payload }
    }
    expect(ebookBlockSchema.safeParse(stripped(groupedChoiceBlock())).success).toBe(false)
    expect(ebookBlockSchema.safeParse(stripped(choiceSegmentFillBlock())).success).toBe(false)
    const migrated = migrateEbookDocument(docOf(stripped(groupedChoiceBlock()) as EbookBlock, plainFillBlock()), { tolerateUnknownBlocks: true })
    if (!migrated.ok) throw new Error('migration failed')
    expect(migrated.replacedBlocks.map((block) => [block.blockId, block.kind])).toEqual([['b3g-choice', 'exercise-choice']])
    expect(migrated.document.pages[0]!.blocks.map((block) => block.kind)).toEqual(['custom', 'exercise-fill'])
  })

  it('refuses items next to groups, a block with neither, a single group, an empty group and a group of only context lines', () => {
    const both = groupedChoiceBlock()
    both.payload.items = [oxItem('b3g-c9', '아홉째 문장')]
    expect(ebookBlockSchema.safeParse(both).success).toBe(false)

    const neither = groupedChoiceBlock()
    neither.payload.groups = undefined
    expect(ebookBlockSchema.safeParse(neither).success).toBe(false)

    const single = groupedChoiceBlock()
    single.payload.groups = [{ groupId: 'g1', items: [oxItem('b3g-c1', '첫째 문장'), oxItem('b3g-c3', '셋째 문장')] }]
    expect(ebookBlockSchema.safeParse(single).success).toBe(false)

    const empty = groupedChoiceBlock()
    empty.payload.groups![1]!.items = []
    expect(ebookBlockSchema.safeParse(empty).success).toBe(false)

    const contextOnly = choiceSegmentFillBlock()
    contextOnly.payload.groups![1]!.items = [{ itemId: 'b3g-ctx', isContext: true, segments: [{ kind: 'text', text: '설명입니다.' }] }]
    expect(ebookBlockSchema.safeParse(contextOnly).success).toBe(false)
  })

  it('refuses a group with neither a passage nor a picture, and an alt text without a picture', () => {
    const bare = groupedChoiceBlock()
    bare.payload.groups![0]!.prompt = undefined
    expect(ebookBlockSchema.safeParse(bare).success).toBe(false)

    const altOnly = groupedChoiceBlock()
    altOnly.payload.groups![0]!.alt = '교실 그림'
    expect(ebookBlockSchema.safeParse(altOnly).success).toBe(false)

    const described = groupedChoiceBlock()
    described.payload.groups![1]!.alt = '교실 그림'
    expect(ebookBlockSchema.safeParse(described).success).toBe(true)
  })

  it('refuses a repeated groupId, a colon in a block or group id and an item id used twice', () => {
    const repeated = groupedChoiceBlock()
    repeated.payload.groups![1]!.groupId = 'g1'
    expect(ebookBlockSchema.safeParse(repeated).success).toBe(false)

    const colonGroup = groupedChoiceBlock()
    colonGroup.payload.groups![0]!.groupId = 'g:1'
    expect(ebookBlockSchema.safeParse(colonGroup).success).toBe(false)

    const colonBlock = groupedChoiceBlock()
    colonBlock.blockId = 'b3g:choice'
    expect(ebookBlockSchema.safeParse(colonBlock).success).toBe(false)

    const twice = groupedChoiceBlock()
    twice.payload.groups![1]!.items = [oxItem('b3g-c2', '둘째 문장')]
    expect(ebookChapterDocumentSchema.safeParse(docOf(twice)).success).toBe(false)
  })

  it('refuses groups in a dialogue fill block', () => {
    const dialogue = choiceSegmentFillBlock()
    dialogue.payload.layout = 'dialogue'
    expect(ebookBlockSchema.safeParse(dialogue).success).toBe(false)
  })
})

describe('Book 3 choice segments in a fill sentence (G3): schema', () => {
  it('refuses a correct option that is not listed, repeated options, a colon in choiceId and a choice in a context item', () => {
    const segOf = (block: FillBlock) => {
      const seg = block.payload.items![0]!.segments![1]!
      if (seg.kind !== 'choice') throw new Error('fixture')
      return seg
    }
    const wrongCorrect = plainFillBlock()
    segOf(wrongCorrect).correctOptionId = 'b3g-f1-z'
    expect(ebookBlockSchema.safeParse(wrongCorrect).success).toBe(false)

    const repeatedOption = plainFillBlock()
    segOf(repeatedOption).options[1]!.optionId = 'b3g-f1-a'
    segOf(repeatedOption).correctOptionId = 'b3g-f1-a'
    expect(ebookBlockSchema.safeParse(repeatedOption).success).toBe(false)

    const colon = plainFillBlock()
    segOf(colon).choiceId = 'b3g:f1-c'
    expect(ebookBlockSchema.safeParse(colon).success).toBe(false)

    const context = plainFillBlock()
    context.payload.items![0]!.isContext = true
    expect(ebookBlockSchema.safeParse(context).success).toBe(false)
  })

  it('counts a choice segment as the gradable part of an item, and refuses a choiceId equal to a blankId', () => {
    expect(ebookBlockSchema.safeParse(plainFillBlock()).success).toBe(true)

    const clash = plainFillBlock()
    const segs = clash.payload.items![0]!.segments!
    clash.payload.items![0]!.segments = [...segs, { kind: 'blank', blankId: 'b3g-f1-c', acceptedAnswers: ['x'] }]
    expect(ebookBlockSchema.safeParse(clash).success).toBe(false)
  })

  it('refuses two choice segments of a chapter that share an option id', () => {
    const other = plainFillBlock()
    other.blockId = 'b3g-plain-2'
    other.payload.items![0]!.itemId = 'b3g-f9'
    const seg = other.payload.items![0]!.segments![1]!
    if (seg.kind !== 'choice') throw new Error('fixture')
    seg.choiceId = 'b3g-f9-c'
    expect(ebookChapterDocumentSchema.safeParse(docOf(plainFillBlock(), other)).success).toBe(false)
  })
})

describe('Book 3 groups and choice segments: media, keys, grading, semantics', () => {
  it('lists group pictures for the media check and group prompts as translation keys', () => {
    const doc = docOf(groupedChoiceBlock(), choiceSegmentFillBlock())
    expect(extractMediaAssetIds(doc)).toEqual(expect.arrayContaining(['asset-scene', 'asset-map']))
    const keys = extractTranslationKeys(doc)
    expect(keys).toEqual(
      expect.arrayContaining([translationKey.groupPrompt('b3g-choice', 'g1'), translationKey.groupPrompt('b3g-choice', 'g2'), translationKey.groupPrompt('b3g-fill', 'g1')]),
    )
    expect(keys).not.toContain(translationKey.groupPrompt('b3g-fill', 'g2'))
    expect(keys).toContain(translationKey.groupAlt('b3g-choice', 'g2'))
    expect(keys).not.toContain(translationKey.groupAlt('b3g-choice', 'g1'))
  })

  it('parses a group prompt key and refuses one without a group id', () => {
    expect(parseTranslationKey('groupPrompt:b3g-choice:g1')).toEqual({ scope: 'groupPrompt', id: 'b3g-choice:g1' })
    expect(parseTranslationKey('groupPrompt:b3g-choice')).toBeNull()
    expect(parseTranslationKey('groupAlt:b3g-choice:g2')).toEqual({ scope: 'groupAlt', id: 'b3g-choice:g2' })
    expect(parseTranslationKey('groupAlt:b3g-choice')).toBeNull()
  })

  it('grades a choice segment by its single picked option', () => {
    const block = choiceSegmentFillBlock()
    const all = new Set(['asset-map'])
    expect(gradeExerciseBlock(block, {}, { availableMediaAssetIds: all }).items).toEqual([
      { itemId: 'b3g-f1-c', status: 'unanswered' },
      { itemId: 'b3g-f2-b', status: 'unanswered' },
    ])
    const right = gradeExerciseBlock(block, { 'b3g-f1-c': { kind: 'choice', optionIds: ['b3g-f1-b'] }, 'b3g-f2-b': { kind: 'text', value: '에' } }, { availableMediaAssetIds: all })
    expect(right.items).toEqual([
      { itemId: 'b3g-f1-c', status: 'correct' },
      { itemId: 'b3g-f2-b', status: 'correct' },
    ])
    const wrong = gradeExerciseBlock(block, { 'b3g-f1-c': { kind: 'choice', optionIds: ['b3g-f1-a'] } }, { availableMediaAssetIds: all })
    expect(wrong.items[0]).toEqual({ itemId: 'b3g-f1-c', status: 'incorrect' })
    const both = gradeExerciseBlock(block, { 'b3g-f1-c': { kind: 'choice', optionIds: ['b3g-f1-a', 'b3g-f1-b'] } }, { availableMediaAssetIds: all })
    expect(both.items[0]).toEqual({ itemId: 'b3g-f1-c', status: 'incorrect' })
    expect(extractGradableItems(block).map((item) => item.itemId)).toEqual(['b3g-f1-c', 'b3g-f2-b'])
  })

  it('marks only the items of a group whose picture is missing as unavailable', () => {
    const fill = gradeExerciseBlock(choiceSegmentFillBlock(), {}, { availableMediaAssetIds: new Set() })
    expect(fill.items).toEqual([
      { itemId: 'b3g-f1-c', status: 'unanswered' },
      { itemId: 'b3g-f2-b', status: 'unavailable_media' },
    ])
    const choice = gradeExerciseBlock(groupedChoiceBlock(), {}, { availableMediaAssetIds: new Set() })
    expect(choice.items.map((item) => item.status)).toEqual(['unanswered', 'unanswered', 'unavailable_media'])
  })

  it('needs a version bump when an item moves to another group, a group picture changes or a choice answer changes', () => {
    const before = docOf(groupedChoiceBlock(), choiceSegmentFillBlock())

    const moved = docOf(groupedChoiceBlock(), choiceSegmentFillBlock())
    const movedChoice = moved.pages[0]!.blocks[0] as ChoiceBlock
    movedChoice.payload.groups = [
      { groupId: 'g1', prompt: '첫째 글입니다.', items: [oxItem('b3g-c1', '첫째 문장')] },
      { groupId: 'g2', prompt: '둘째 글입니다.', assetId: 'asset-scene', items: [oxItem('b3g-c2', '둘째 문장'), oxItem('b3g-c3', '셋째 문장')] },
    ]
    expect(diffExerciseSemantics(before, moved).map((v) => v.itemId)).toEqual(['b3g-c2'])

    const repictured = docOf(groupedChoiceBlock(), choiceSegmentFillBlock())
    ;(repictured.pages[0]!.blocks[0] as ChoiceBlock).payload.groups![1]!.assetId = 'asset-other'
    expect(diffExerciseSemantics(before, repictured).map((v) => v.itemId)).toEqual(['b3g-c3'])

    const reanswered = docOf(groupedChoiceBlock(), choiceSegmentFillBlock())
    const seg = (reanswered.pages[0]!.blocks[1] as FillBlock).payload.groups![0]!.items[0]!.segments![1]!
    if (seg.kind !== 'choice') throw new Error('fixture')
    seg.correctOptionId = 'b3g-f1-a'
    expect(diffExerciseSemantics(before, reanswered).map((v) => v.itemId)).toEqual(['b3g-f1-c'])
  })

  it('keeps the version when only a group prompt or a groupId changes', () => {
    const before = docOf(groupedChoiceBlock(), choiceSegmentFillBlock())
    const reworded = docOf(groupedChoiceBlock(), choiceSegmentFillBlock())
    ;(reworded.pages[0]!.blocks[0] as ChoiceBlock).payload.groups![0]!.prompt = '고친 글입니다.'
    expect(diffExerciseSemantics(before, reworded)).toEqual([])

    const renamed = docOf(groupedChoiceBlock(), choiceSegmentFillBlock())
    const renamedGroups = (renamed.pages[0]!.blocks[0] as ChoiceBlock).payload.groups!
    renamedGroups[0]!.groupId = 'ga'
    renamedGroups[1]!.groupId = 'gb'
    expect(diffExerciseSemantics(before, renamed)).toEqual([])
  })

  it('collects the option ids of a choice segment, so a deleted one cannot be reused', () => {
    const doc = docOf(plainFillBlock())
    expect([...collectEbookDocumentIds(doc)]).toEqual(expect.arrayContaining(['b3g-f1-c', 'b3g-f1-a', 'b3g-f1-b']))
    expect(checkNoReusedDeletedIds(new Set(['b3g-f1-a']), doc)).not.toEqual([])
  })

  it('flags a group prompt that types its own number, in the document and in a translation', () => {
    const block = groupedChoiceBlock()
    block.payload.groups![0]!.prompt = '(1) 첫째 글입니다.'
    const doc = docOf(block)
    const issues = findDuplicateItemIndexIssues(doc, { [translationKey.groupPrompt('b3g-choice', 'g2')]: '(2) Đoạn thứ hai.' })
    expect(issues.map((issue) => [issue.source, issue.itemId, issue.prefix])).toEqual([
      ['document', 'g1', '(1)'],
      ['translation', 'g2', '(2)'],
    ])
  })
})

describe('Book 3 groups and choice segments: rendering', () => {
  it('numbers groups 1, 2 and items ①② inside each group', () => {
    const block = groupedChoiceBlock()
    expect(computeItemNumbers(exerciseBlockItems(block.payload), exerciseBlockGroups(block.payload))).toEqual(['①', '②', '①'])
    expect(computeItemLabels(exerciseBlockItems(block.payload), exerciseBlockGroups(block.payload))).toEqual(['(1)①', '(1)②', '(2)①'])
    expect(computeItemNumbers([{ itemId: 'a' }, { itemId: 'b', isContext: true }, { itemId: 'c' }], undefined)).toEqual([1, null, 2])
  })

  it('draws each group with its passage and picture before its items', () => {
    const host = makeHost({ translations: { [translationKey.groupPrompt('b3g-choice', 'g1')]: 'Đoạn thứ nhất.' } })
    const { container } = render(<EbookChapterRenderer document={docOf(groupedChoiceBlock())} host={host} />)
    const groups = [...container.querySelectorAll('[data-item-group]')]
    expect(groups.map((el) => el.getAttribute('data-item-group'))).toEqual(['g1', 'g2'])
    const first = groups[0]!
    expect(first.getAttribute('role')).toBe('group')
    expect(first.querySelector('[data-group-stimulus]')?.textContent).toContain('첫째 글입니다.')
    expect(first.querySelector('[data-group-stimulus]')?.textContent).toContain('Đoạn thứ nhất.')
    const picture = groups[1]!.querySelector('img')
    expect(picture?.getAttribute('src')).toBe('https://media.example/asset-scene.webp')
    expect(picture?.getAttribute('alt')).toBe('ebook.exercise.groupPicture')
    const described = groupedChoiceBlock()
    described.payload.groups![1]!.alt = '교실 그림'
    const second = render(<EbookChapterRenderer document={docOf(described)} host={makeHost()} />)
    expect(second.container.querySelector('[data-item-group="g2"] img')?.getAttribute('alt')).toBe('교실 그림')
    const translated = render(
      <EbookChapterRenderer
        document={docOf(described)}
        host={makeHost({ translations: { [translationKey.groupAlt('b3g-choice', 'g2')]: 'Tranh lớp học' } })}
      />,
    )
    expect(translated.container.querySelector('[data-item-group="g2"] img')?.getAttribute('alt')).toBe('Tranh lớp học')
    expect(first.textContent).toContain('첫째 문장')
    expect(first.textContent).not.toContain('셋째 문장')
  })

  it('shows group numbers in parentheses and circled item numbers as they are in the series kit', async () => {
    const volume = await loadVolumeDefinition('korean-general/book-1')
    const { container } = render(<EbookChapterRenderer document={docOf(groupedChoiceBlock())} host={makeHost()} volume={volume} mode="crafted" />)
    const numbers = [...container.querySelectorAll('.kg-accent-ink')].map((el) => el.textContent)
    expect(numbers).toEqual(['(1)', '①', '②', '(2)', '①'])
  })

  it('lets the learner pick an option inside a fill sentence', () => {
    const onAnswerChange = vi.fn()
    const { container } = render(<EbookChapterRenderer document={docOf(choiceSegmentFillBlock())} host={makeHost({ onAnswerChange })} />)
    const segment = container.querySelector('[data-fill-choice="b3g-f1-c"]')
    expect(segment).not.toBeNull()
    const buttons = [...segment!.querySelectorAll('button')]
    expect(buttons.map((b) => b.textContent)).toEqual(['에', '에서'])
    fireEvent.click(buttons[1]!)
    expect(onAnswerChange).toHaveBeenCalledWith(
      { blockId: 'b3g-fill', exerciseVersion: 1, itemId: 'b3g-f1-c' },
      { kind: 'choice', optionIds: ['b3g-f1-b'] },
    )
  })

  it('does not show a group translation when the group has no passage of its own', () => {
    const host = makeHost({ translations: { [translationKey.groupPrompt('b3g-fill', 'g2')]: 'Không có đoạn gốc.' } })
    const { container } = render(<EbookChapterRenderer document={docOf(choiceSegmentFillBlock())} host={host} />)
    expect(container.textContent).not.toContain('Không có đoạn gốc.')
  })

  it('labels each answer with its group and number, without internal ids', () => {
    const { container } = render(<EbookChapterRenderer document={docOf(groupedChoiceBlock(), choiceSegmentFillBlock())} host={makeHost()} />)
    const choiceGroup = container.querySelector('[data-fill-choice="b3g-f1-c"] [role="group"]')
    expect(choiceGroup?.getAttribute('aria-label')).toBe('#(1)①')
    expect(container.innerHTML).not.toContain('(b3g-f1-c)')
  })

  it('keeps the sentence punctuation with the options and puts the grade after it once checked', () => {
    const host = makeHost({
      answers: { 'b3g-plain:b3g-f1-c': { value: { kind: 'choice', optionIds: ['b3g-f1-a'] }, exerciseVersion: 1, checked: true } },
    })
    const { container } = render(<EbookChapterRenderer document={docOf(plainFillBlock())} host={host} />)
    const segment = container.querySelector('[data-fill-choice="b3g-f1-c"]')!
    expect([...segment.querySelectorAll('button')].every((button) => button.disabled)).toBe(true)
    const order = [...segment.querySelectorAll('[role="group"], [data-fill-choice-trailing], [data-grade-badge]')].map((el) =>
      el.hasAttribute('role') ? 'options' : el.hasAttribute('data-fill-choice-trailing') ? `punct:${el.textContent ?? ''}` : 'badge',
    )
    expect(order).toEqual(['options', 'punct:.', 'badge'])
    const trailing = segment.querySelector('[data-fill-choice-trailing]')!
    expect(trailing.parentElement?.className).not.toContain('whitespace-nowrap')
    expect(trailing.className).toContain('shrink-0')
    expect(trailing.previousElementSibling?.textContent).toBe('에서')
  })

  it('keeps a closing bracket after a choice with the options', () => {
    const block = plainFillBlock()
    const sentence = block.payload.items![0]!
    sentence.segments = [{ kind: 'text', text: '(학교' }, sentence.segments![1]!, { kind: 'text', text: ') 공부해요.' }]
    const host = makeHost({
      answers: { 'b3g-plain:b3g-f1-c': { value: { kind: 'choice', optionIds: ['b3g-f1-a'] }, exerciseVersion: 1, checked: true } },
    })
    const { container } = render(<EbookChapterRenderer document={docOf(block)} host={host} />)
    const segment = container.querySelector('[data-fill-choice="b3g-f1-c"]')!
    expect(segment.querySelector('[data-fill-choice-trailing]')?.textContent).toBe(')')
    expect(container.textContent?.split(')').length).toBe(2)
    expect(container.textContent).toContain(' 공부해요.')
  })
})
