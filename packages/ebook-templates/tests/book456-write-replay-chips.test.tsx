import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  collectReplayCues,
  diffExerciseSemantics,
  ebookBlockSchema,
  ebookChapterDocumentSchema,
  exerciseWriteBlockSchema,
  extractTranslationKeys,
  findReplayReferenceIssues,
  findUnexpectedLocalizedText,
  gradeExerciseBlock,
  type EbookBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'

afterEach(cleanup)

type WriteBlock = Extract<EbookBlock, { kind: 'exercise-write' }>

const LISTENING_CUE = { cueId: 'q2-cue', trackKey: 'cd1-track-04', assetId: null, label: 'TRACK 04', transcriptFallback: '대화 내용' }

function listeningBlock(): EbookBlock {
  return {
    kind: 'exercise-choice',
    blockId: 'q2',
    exerciseVersion: 1,
    payload: {
      prompt: '잘 듣고 알맞은 것을 고르세요.',
      audioCue: LISTENING_CUE,
      items: [
        {
          itemId: 'q2-1',
          prompt: '두 사람은 어디에서 만납니까?',
          options: [
            { optionId: 'q2-1-a', label: 'ⓐ 학교' },
            { optionId: 'q2-1-b', label: 'ⓑ 공원' },
          ],
          correctOptionIds: ['q2-1-a'],
        },
      ],
    },
  }
}

function interpretBlock(overrides: Partial<WriteBlock['payload']> = {}, blockId = 'q4'): WriteBlock {
  return {
    kind: 'exercise-write',
    blockId,
    exerciseVersion: 1,
    payload: {
      prompt: '다시 한 번 듣고 들은 내용을 통역해 보세요.',
      replayOf: { blockId: 'q2' },
      responseLanguage: 'vi',
      items: [{ itemId: `${blockId}-1`, sampleAnswer: 'Hai người gặp nhau ở trường.' }],
      ...overrides,
    },
  }
}

function chipBlock(cueChips: string[] | undefined): WriteBlock {
  return {
    kind: 'exercise-write',
    blockId: 'w1',
    exerciseVersion: 1,
    payload: {
      prompt: '메모를 보고 글을 쓰세요.',
      surface: 'notebook',
      items: [
        { itemId: 'w1-1', prompt: '가족이란?', ...(cueChips === undefined ? {} : { cueChips }) },
        { itemId: 'w1-2', prompt: '미래의 가족' },
      ],
    },
  }
}

function docOf(...blocks: EbookBlock[]): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-6',
    pages: [{ pageId: 'p1', pageOrder: 1, pageLabel: '1', pageKind: 'listening', blocks }],
  }
}

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key) => key,
    controls: {
      Button: ({ children, onClick, ariaLabel, disabled, ariaDisabled, dataAction }) => (
        <button
          type="button"
          onClick={ariaDisabled ? undefined : onClick}
          aria-label={ariaLabel}
          disabled={disabled}
          aria-disabled={ariaDisabled || undefined}
          data-action={dataAction}
        >
          {children}
        </button>
      ),
      Input: () => null,
      Textarea: () => null,
    },
    resolveMediaUrl: () => null,
    resolveAudioTrackUrl: (trackKey) => (trackKey === 'cd1-track-04' ? 'https://audio.example/04.mp3' : null),
    answers: {},
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    onAudioPending: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation: false,
    translations: {},
    ...overrides,
  }
}

describe('S6 replayOf and responseLanguage: schema', () => {
  it('accepts an interpreting block that replays another block and answers in Vietnamese', () => {
    expect(ebookBlockSchema.safeParse(interpretBlock()).success).toBe(true)
    expect(ebookChapterDocumentSchema.safeParse(docOf(listeningBlock(), interpretBlock())).success).toBe(true)
  })

  it('rejects a malformed replayOf or responseLanguage', () => {
    expect(ebookBlockSchema.safeParse(interpretBlock({ replayOf: { blockId: '' } })).success).toBe(false)
    expect(ebookBlockSchema.safeParse(interpretBlock({ replayOf: { blockId: 'q2', cueId: 'x' } as never })).success).toBe(false)
    expect(ebookBlockSchema.safeParse(interpretBlock({ responseLanguage: 'Vietnamese' })).success).toBe(false)
  })

  it('rejects a replay block that also has its own audio, or replays itself', () => {
    const ownAudio = ebookBlockSchema.safeParse(interpretBlock({ audioCue: { cueId: 'own', trackKey: 'cd1-track-05' } }))
    expect(ownAudio.success).toBe(false)
    expect(ownAudio.error?.issues[0]?.path).toEqual(['payload', 'replayOf'])
    const itemAudio = interpretBlock()
    itemAudio.payload.items[0] = { itemId: 'q4-1', audioCue: { cueId: 'own-item', trackKey: 'cd1-track-05' } }
    expect(ebookBlockSchema.safeParse(itemAudio).success).toBe(false)
    expect(ebookBlockSchema.safeParse(interpretBlock({ replayOf: { blockId: 'q4' } })).success).toBe(false)
  })

  it('rejects responseLanguage on a translation surface, whose answer is the source language of the book', () => {
    const block = interpretBlock({ replayOf: undefined, surface: 'translation' })
    block.payload.items = [{ itemId: 'q4-1', translationSource: { languageCode: 'vi' } }]
    expect(ebookBlockSchema.safeParse(block).success).toBe(false)
  })

  it('rejects replayOf inside an exercise-set part, where only the shared stem carries audio', () => {
    const set = {
      kind: 'exercise-set',
      blockId: 's1',
      exerciseVersion: 1,
      payload: {
        audioCue: { cueId: 's1-cue', trackKey: 'cd1-track-06' },
        parts: [
          { partId: 'a', kind: 'exercise-write', payload: { replayOf: { blockId: 'q2' }, items: [{ itemId: 's1-a1' }] } },
          { partId: 'b', kind: 'exercise-write', payload: { items: [{ itemId: 's1-b1' }] } },
        ],
      },
    }
    expect(ebookBlockSchema.safeParse(set).success).toBe(false)
    const withLanguage = structuredClone(set)
    withLanguage.payload.parts[0]!.payload = { responseLanguage: 'vi', items: [{ itemId: 's1-a1' }] } as never
    expect(ebookBlockSchema.safeParse(withLanguage).success).toBe(true)
  })

  it('reads the new fields on an old client as a plain write block (both fields are dropped)', () => {
    const oldPayload = exerciseWriteBlockSchema.shape.payload.omit({ replayOf: true, responseLanguage: true })
    const parsed = oldPayload.parse(interpretBlock().payload)
    expect('replayOf' in parsed || 'responseLanguage' in parsed).toBe(false)
  })
})

describe('S6 replayOf: chapter reference check', () => {
  it('finds nothing when the target exists in the chapter and has an audio cue', () => {
    expect(findReplayReferenceIssues(docOf(listeningBlock(), interpretBlock()))).toEqual([])
  })

  it('reports a missing target, a target without audioCue, and a target that only replays', () => {
    const noAudio: EbookBlock = { kind: 'page-note', blockId: 'note', payload: { tone: 'info', body: '메모' } }
    const issues = findReplayReferenceIssues(
      docOf(noAudio, interpretBlock({ replayOf: { blockId: 'gone' } }, 'a'), interpretBlock({ replayOf: { blockId: 'note' } }, 'b'), interpretBlock({ replayOf: { blockId: 'a' } }, 'c')),
    )
    expect(issues.map((issue) => [issue.blockId, issue.targetBlockId, issue.reason])).toEqual([
      ['a', 'gone', 'target_missing'],
      ['b', 'note', 'target_without_audio'],
      ['c', 'a', 'target_without_audio'],
    ])
    expect(issues[0]?.path).toBe('pages[0].blocks[1].payload.replayOf.blockId')
  })

  it('collects the replay cue of every block that carries a block-level audio cue', () => {
    const cues = collectReplayCues(docOf(listeningBlock(), interpretBlock()))
    expect(cues.get('q2')).toEqual(LISTENING_CUE)
    expect(cues.has('q4')).toBe(false)
  })
})

describe('S6 replayOf and responseLanguage: grading, language guard and diff', () => {
  it('marks the interpreting item as waiting for media when the replayed track is missing, like the target block', () => {
    const block = interpretBlock()
    const replayCues = collectReplayCues(docOf(listeningBlock(), block))
    const answers = { 'q4-1': { kind: 'text' as const, value: 'Hai người gặp ở trường.' } }
    expect(gradeExerciseBlock(block, answers, { availableTrackKeys: new Set(['cd1-track-04']), replayCues }).items).toEqual([{ itemId: 'q4-1', status: 'draft' }])
    expect(gradeExerciseBlock(block, answers, { availableTrackKeys: new Set(), replayCues }).items).toEqual([{ itemId: 'q4-1', status: 'unavailable_media' }])
    const target = listeningBlock()
    expect(target.kind === 'exercise-choice' && gradeExerciseBlock(target, {}, { availableTrackKeys: new Set() }).items[0]?.status).toBe('unavailable_media')
  })

  it('lets a Vietnamese sample answer through the source-language guard only when the response language is not Korean', () => {
    expect(findUnexpectedLocalizedText(docOf(listeningBlock(), interpretBlock()))).toEqual([])
    const korean = findUnexpectedLocalizedText(docOf(listeningBlock(), interpretBlock({ responseLanguage: 'ko' })))
    expect(korean.map((issue) => issue.path)).toEqual(['pages[0].blocks[1].payload.items[0].sampleAnswer'])
    const unset = findUnexpectedLocalizedText(docOf(listeningBlock(), interpretBlock({ responseLanguage: undefined })))
    expect(unset).toHaveLength(1)
    const promptLeak = findUnexpectedLocalizedText(docOf(listeningBlock(), interpretBlock({ prompt: 'Nghe lại' })))
    expect(promptLeak.map((issue) => issue.path)).toEqual(['pages[0].blocks[1].payload.prompt'])
  })

  it('asks for a new exerciseVersion when the replayed block or the response language changes', () => {
    const before = docOf(listeningBlock(), interpretBlock())
    const retarget = docOf(listeningBlock(), interpretBlock({ replayOf: { blockId: 'other' } }))
    expect(diffExerciseSemantics(before, retarget).map((v) => [v.itemId, v.reason])).toEqual([['q4-1', 'options_changed']])
    const language = docOf(listeningBlock(), interpretBlock({ responseLanguage: 'en' }))
    expect(diffExerciseSemantics(before, language).map((v) => v.reason)).toEqual(['options_changed'])
    const bumped = docOf(listeningBlock(), { ...interpretBlock({ responseLanguage: 'en' }), exerciseVersion: 2 })
    expect(diffExerciseSemantics(before, bumped)).toEqual([])
    expect(diffExerciseSemantics(before, docOf(listeningBlock(), interpretBlock({ prompt: '다시 듣고 통역하세요.' })))).toEqual([])
  })

  it('adds no translation key', () => {
    const plain = docOf(listeningBlock(), interpretBlock({ replayOf: undefined, responseLanguage: undefined }))
    expect(extractTranslationKeys(docOf(listeningBlock(), interpretBlock()))).toEqual(extractTranslationKeys(plain))
  })
})

describe('S6 replayOf and responseLanguage: renderer', () => {
  it('draws one replay button that plays the target cue and labels the answer box with the response language', () => {
    const onPlayAudio = vi.fn()
    const { container } = render(<EbookChapterRenderer document={docOf(listeningBlock(), interpretBlock())} host={makeHost({ onPlayAudio })} />)
    const write = container.querySelector('[data-block="q4"]')!
    const replay = write.querySelectorAll('[data-replay-of="q2"] button')
    expect(replay).toHaveLength(1)
    expect(replay[0]!.textContent).toContain('ebook.write.replay')
    fireEvent.click(replay[0]!)
    expect(onPlayAudio).toHaveBeenCalledWith(expect.objectContaining({ cueId: 'q2-cue', trackKey: 'cd1-track-04' }))
    expect(write.querySelector('textarea')?.getAttribute('lang')).toBe('vi')
  })

  it('takes the missing-media path of the target when the replayed track has no audio', () => {
    const onAudioPending = vi.fn()
    const host = makeHost({ onAudioPending, resolveAudioTrackUrl: () => null })
    const { container } = render(
      <EbookChapterRenderer document={docOf(listeningBlock(), interpretBlock())} host={host} availableTrackKeys={new Set()} />,
    )
    fireEvent.click(container.querySelector('[data-replay-of="q2"] button')!)
    expect(onAudioPending).toHaveBeenCalledWith(expect.objectContaining({ cueId: 'q2-cue' }))
    expect(container.querySelector('[data-block="q4"] [data-grade-badge="unavailable_media"]')).not.toBeNull()
    expect(container.querySelector('[data-block="q2"] [data-grade-badge="unavailable_media"]')).not.toBeNull()
  })

  it('keeps Check off for an answered interpreting item whose replayed track is not offline', () => {
    const answers = { 'q4:q4-1': { value: { kind: 'text' as const, value: 'Họ gặp ở trường.' }, exerciseVersion: 1, checked: false } }
    const missing = render(
      <EbookChapterRenderer document={docOf(listeningBlock(), interpretBlock())} host={makeHost({ answers })} availableTrackKeys={new Set()} />,
    )
    const missingCheck = missing.container.querySelector('[data-block="q4"]')!
    expect((within(missingCheck as HTMLElement).getByText('ebook.exercise.check') as HTMLButtonElement).getAttribute('aria-disabled')).toBe('true')
    missing.unmount()
    const present = render(
      <EbookChapterRenderer document={docOf(listeningBlock(), interpretBlock())} host={makeHost({ answers })} availableTrackKeys={new Set(['cd1-track-04'])} />,
    )
    const presentCheck = present.container.querySelector('[data-block="q4"]')!
    expect((within(presentCheck as HTMLElement).getByText('ebook.exercise.check') as HTMLButtonElement).hasAttribute('aria-disabled')).toBe(false)
  })

  it('finds the target on another page even when only the replay page is rendered', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-general/book-6',
      pages: [
        { pageId: 'p1', pageOrder: 1, pageLabel: '1', pageKind: 'listening', blocks: [listeningBlock()] },
        { pageId: 'p2', pageOrder: 2, pageLabel: '2', pageKind: 'listening', blocks: [interpretBlock()] },
      ],
    }
    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} activePageId="p2" />)
    expect(container.querySelectorAll('[data-replay-of="q2"] button')).toHaveLength(1)
  })

  it('draws no replay button when the target cannot be found, and keeps a plain write block unchanged', () => {
    const { container } = render(<EbookChapterRenderer document={docOf(interpretBlock(), chipBlock(undefined))} host={makeHost()} />)
    expect(container.querySelectorAll('[data-replay-of]')).toHaveLength(0)
    expect(container.querySelector('[data-block="w1"] textarea')?.hasAttribute('lang')).toBe(false)
  })
})

describe('S7 cueChips: schema, guard and diff', () => {
  it('accepts one to four chips per item and rejects none, five or a blank chip', () => {
    expect(ebookBlockSchema.safeParse(chipBlock(['-더라고요'])).success).toBe(true)
    expect(ebookBlockSchema.safeParse(chipBlock(['-더라고요', '-는 바람에', '-(으)ㄹ 뿐만 아니라', '-거든요'])).success).toBe(true)
    expect(ebookBlockSchema.safeParse(chipBlock([])).success).toBe(false)
    expect(ebookBlockSchema.safeParse(chipBlock(['a', 'b', 'c', 'd', 'e'])).success).toBe(false)
    expect(ebookBlockSchema.safeParse(chipBlock([' '])).success).toBe(false)
  })

  it('reads chips on an old client as an item without chips (the field is dropped)', () => {
    const oldItem = z.object({ itemId: z.string(), prompt: z.string().optional() })
    expect('cueChips' in oldItem.parse(chipBlock(['-더라고요']).payload.items[0])).toBe(false)
  })

  it('checks chips with the source-language guard, as Korean source text', () => {
    const issues = findUnexpectedLocalizedText(docOf(chipBlock(['-더라고요', 'dùng'])))
    expect(issues.map((issue) => issue.path)).toEqual(['pages[0].blocks[0].payload.items[0].cueChips[1]'])
  })

  it('asks for a new exerciseVersion when the chips of an item change', () => {
    const before = docOf(chipBlock(['-더라고요']))
    expect(diffExerciseSemantics(before, docOf(chipBlock(['-는 바람에']))).map((v) => [v.itemId, v.reason])).toEqual([['w1-1', 'options_changed']])
    expect(diffExerciseSemantics(before, docOf(chipBlock(undefined))).map((v) => v.itemId)).toEqual(['w1-1'])
    expect(diffExerciseSemantics(before, docOf(chipBlock(['-더라고요'])))).toEqual([])
  })
})

describe('S7 cueChips: renderer', () => {
  it('draws the kit label and the chips under the prompt of the item that has them', () => {
    const { container } = render(<EbookChapterRenderer document={docOf(chipBlock(['-더라고요', '-는 바람에']))} host={makeHost()} />)
    const groups = container.querySelectorAll('[data-cue-chips]')
    expect(groups).toHaveLength(1)
    const group = groups[0]!
    expect(group.getAttribute('role')).toBe('group')
    const label = document.getElementById(group.getAttribute('aria-labelledby') ?? '')
    expect(label?.textContent).toBe('ebook.write.cueChips')
    expect([...group.querySelectorAll('[data-cue-chip]')].map((chip) => chip.textContent)).toEqual(['-더라고요', '-는 바람에'])
    const prompt = [...container.querySelectorAll('[data-numbered-row]')][0]!
    expect(prompt.contains(group)).toBe(true)
    expect(prompt.textContent?.indexOf('가족이란?')).toBeLessThan(prompt.textContent?.indexOf('-더라고요') ?? -1)
  })
})
