import '@memox/ebook-templates/registry'
import type { EbookChapterDocument } from '@memox/ebook-templates/schema'
import { describe, expect, it } from 'vitest'

import { extractAudioTrackSlots, matchAudioFilesToSlots, normalizeTrackStem } from './chapter-audio-slots'
import { validateChapterDraft } from './chapter-validation'

function makePureDoc(overrides?: Partial<EbookChapterDocument>): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-1',
    direction: 'ltr',
    pages: [
      {
        pageId: 'u1-p01',
        pageOrder: 1,
        pageLabel: '31',
        side: 'right',
        pageKind: 'vocab-page',
        blocks: [
          {
            blockId: 'u1-b01',
            kind: 'vocab-grid',
            payload: {
              columns: 2,
              entries: [
                {
                  vocabId: 'u1-v-1',
                  term: '한국',
                  audioCue: { cueId: 'u1-c-1', trackKey: 'cd1-track-05', label: 'CD1 Track 05', startMs: 0, endMs: 1200 },
                },
                {
                  vocabId: 'u1-v-2',
                  term: '학생',
                  audioCue: { cueId: 'u1-c-2', trackKey: 'cd1-track-05', startMs: 1300, endMs: 2400 },
                },
              ],
            },
          },
          {
            blockId: 'u1-b02',
            kind: 'exercise-choice',
            exerciseVersion: 1,
            payload: {
              prompt: '알맞은 것을 고르십시오.',
              items: [
                {
                  itemId: 'u1-i-1',
                  prompt: '김서연 씨는 한국 사람입니다.',
                  options: [
                    { optionId: 'u1-o-1', label: 'O' },
                    { optionId: 'u1-o-2', label: 'X' },
                  ],
                  correctOptionIds: ['u1-o-1'],
                  audioCue: { cueId: 'u1-c-3', trackKey: 'cd1-track-06', label: 'CD1 Track 06' },
                },
              ],
            },
          },
        ],
      },
    ],
    ...overrides,
  }
}

describe('validateChapterDraft', () => {
  it('passes for a pure Korean document with matching templateKey and valid translations', () => {
    const doc = makePureDoc()
    const result = validateChapterDraft({
      documentText: JSON.stringify(doc),
      translationTextsByKey: { vi: JSON.stringify({ 'vocab:u1-v-1': 'Hàn Quốc' }) },
      expectedTemplateKey: 'korean-general/book-1',
      previousPublishedDoc: null,
    })

    expect(result.canSave).toBe(true)
    expect(result.canPublish).toBe(true)
    expect(result.issues).toEqual([])
    expect(result.audioTrackSlots).toEqual([
      { track_key: 'cd1-track-05', label: 'CD1 Track 05' },
      { track_key: 'cd1-track-06', label: 'CD1 Track 06' },
    ])
  })

  it('rejects document_json containing hardcoded Vietnamese diacritics for both save and publish', () => {
    const leakyDoc = makePureDoc({
      pages: [
        {
          pageId: 'u1-p01',
          pageOrder: 1,
          pageLabel: '31',
          side: 'right',
          pageKind: 'chapter-opener',
          blocks: [
            {
              blockId: 'u1-b01',
              kind: 'section-heading',
              payload: { badge: '01', title: 'Giới thiệu', level: 1 },
            },
          ],
        },
      ],
    })

    const result = validateChapterDraft({
      documentText: JSON.stringify(leakyDoc),
      translationTextsByKey: {},
      expectedTemplateKey: 'korean-general/book-1',
      previousPublishedDoc: null,
    })

    expect(result.canSave).toBe(false)
    expect(result.canPublish).toBe(false)
    expect(result.issues.some((issue) => issue.kind === 'vietnamese_leak')).toBe(true)
  })

  it('blocks save when a numbered item or its translation repeats the index the template renders', () => {
    const doc = makePureDoc()
    const choice = doc.pages[0]!.blocks[1]!
    if (choice.kind !== 'exercise-choice') throw new Error('fixture changed')
    choice.payload.items![0]!.prompt = '(1) 김서연 씨는 한국 사람입니다.'

    const result = validateChapterDraft({
      documentText: JSON.stringify(doc),
      translationTextsByKey: { vi: JSON.stringify({ 'itemPrompt:u1-b02:u1-i-1': '① Kim Seo-yeon là người Hàn Quốc.' }) },
      expectedTemplateKey: 'korean-general/book-1',
      previousPublishedDoc: null,
    })

    expect(result.canSave).toBe(false)
    expect(result.canPublish).toBe(false)
    expect(result.issues.filter((issue) => issue.kind === 'schema_error').map((issue) => issue.path)).toEqual([
      'pages[0].blocks[1].payload.items[0].prompt',
      'vi:translations["itemPrompt:u1-b02:u1-i-1"]',
    ])
  })

  it('blocks save when an exercise-write replays a block that is missing or has no audio', () => {
    const doc = makePureDoc()
    doc.pages[0]!.blocks.push(
      {
        blockId: 'u1-b03',
        kind: 'exercise-write',
        exerciseVersion: 1,
        payload: { prompt: '다시 듣고 통역하세요.', replayOf: { blockId: 'u1-b01' }, responseLanguage: 'vi', items: [{ itemId: 'u1-w-1' }] },
      },
      {
        blockId: 'u1-b04',
        kind: 'exercise-write',
        exerciseVersion: 1,
        payload: { prompt: '다시 듣고 통역하세요.', replayOf: { blockId: 'u1-gone' }, items: [{ itemId: 'u1-w-2' }] },
      },
    )

    const result = validateChapterDraft({
      documentText: JSON.stringify(doc),
      translationTextsByKey: {},
      expectedTemplateKey: 'korean-general/book-1',
      previousPublishedDoc: null,
    })

    expect(result.canSave).toBe(false)
    expect(result.issues.filter((issue) => issue.kind === 'schema_error').map((issue) => issue.path)).toEqual([
      'pages[0].blocks[2].payload.replayOf.blockId',
      'pages[0].blocks[3].payload.replayOf.blockId',
    ])
  })

  it('accepts an exercise-write that replays a block with an audio cue', () => {
    const doc = makePureDoc()
    const choice = doc.pages[0]!.blocks[1]!
    if (choice.kind !== 'exercise-choice') throw new Error('fixture changed')
    choice.payload.audioCue = { cueId: 'u1-c-9', trackKey: 'cd1-track-07' }
    doc.pages[0]!.blocks.push({
      blockId: 'u1-b03',
      kind: 'exercise-write',
      exerciseVersion: 1,
      payload: { prompt: '다시 듣고 통역하세요.', replayOf: { blockId: 'u1-b02' }, responseLanguage: 'vi', items: [{ itemId: 'u1-w-1', sampleAnswer: 'Chào bạn.' }] },
    })

    const result = validateChapterDraft({
      documentText: JSON.stringify(doc),
      translationTextsByKey: {},
      expectedTemplateKey: 'korean-general/book-1',
      previousPublishedDoc: null,
    })

    expect(result.issues).toEqual([])
  })

  it('rejects publishing when exercise answers change without bumping exerciseVersion', () => {
    const previousDoc = makePureDoc()
    const mutatedDoc = makePureDoc()
    const choiceBlock = mutatedDoc.pages[0]!.blocks[1]!
    if (choiceBlock.kind === 'exercise-choice') {
      choiceBlock.payload.items![0]!.correctOptionIds = ['u1-o-2']
    }

    const blocked = validateChapterDraft({
      documentText: JSON.stringify(mutatedDoc),
      translationTextsByKey: {},
      expectedTemplateKey: 'korean-general/book-1',
      previousPublishedDoc: previousDoc,
    })
    expect(blocked.canPublish).toBe(false)
    expect(blocked.issues.some((issue) => issue.kind === 'exercise_version_violation')).toBe(true)

    if (choiceBlock.kind === 'exercise-choice') {
      choiceBlock.exerciseVersion = 2
    }
    const allowed = validateChapterDraft({
      documentText: JSON.stringify(mutatedDoc),
      translationTextsByKey: {},
      expectedTemplateKey: 'korean-general/book-1',
      previousPublishedDoc: previousDoc,
    })
    expect(allowed.canPublish).toBe(true)
    expect(allowed.issues).toEqual([])
  })

  it('rejects templateKey mismatch against the parent book', () => {
    const doc = makePureDoc({ templateKey: 'korean-general/book-2' })
    const result = validateChapterDraft({
      documentText: JSON.stringify(doc),
      translationTextsByKey: {},
      expectedTemplateKey: 'korean-general/book-1',
      previousPublishedDoc: null,
    })

    expect(result.canSave).toBe(false)
    expect(result.canPublish).toBe(false)
    expect(result.issues.some((issue) => issue.kind === 'template_mismatch')).toBe(true)
  })
})

describe('validateChapterDraft custom blocks, reused ids and translation coverage', () => {
  function withCustomBlock(data: Record<string, unknown>, customTypeId = 'korean-general/book-1:pronunciation-rule-box'): EbookChapterDocument {
    const doc = makePureDoc()
    const page = doc.pages[0]!
    return {
      ...doc,
      pages: [
        {
          ...page,
          blocks: [
            ...page.blocks,
            { blockId: 'u1-b03', kind: 'custom', payload: { customTypeId, payloadVersion: 1, fallbackText: '받침', data } },
          ],
        },
      ],
    }
  }

  function run(doc: EbookChapterDocument, extra: Partial<Parameters<typeof validateChapterDraft>[0]> = {}) {
    return validateChapterDraft({
      documentText: JSON.stringify(doc),
      translationTextsByKey: {},
      expectedTemplateKey: 'korean-general/book-1',
      previousPublishedDoc: null,
      ...extra,
    })
  }

  it('accepts a registered custom payload and blocks an invalid or unregistered one', () => {
    expect(run(withCustomBlock({ examples: [{ written: '한국어', spoken: '한구거' }] })).issues).toEqual([])

    const invalid = run(withCustomBlock({ examples: [] }))
    expect(invalid.issues.map((issue) => issue.kind)).toEqual(['custom_payload_invalid'])
    expect(invalid.canSave).toBe(false)

    const foreignVolume = run(
      withCustomBlock(
        {
          levelNumber: '3',
          scoreLabel: '배점',
          scoreValue: '130점',
          groups: [{ groupId: 'g1', rows: [{ nodes: [{ label: 'A' }] }] }],
        },
        'topik/topik-2-recipe:level-opener',
      ),
    )
    expect(foreignVolume.issues.map((issue) => issue.kind)).toEqual(['custom_payload_unregistered'])
    expect(foreignVolume.canSave).toBe(false)
    expect(foreignVolume.canPublish).toBe(false)

    const unregistered = run(withCustomBlock({}, 'korean-general/book-1:not-a-real-block'))
    expect(unregistered.issues.map((issue) => issue.kind)).toEqual(['custom_payload_unregistered'])
    expect(unregistered.canPublish).toBe(false)
  })

  it('blocks ids that an earlier revision deleted from coming back', () => {
    const result = run(makePureDoc(), { historicalDeletedIds: new Set(['u1-i-1', 'u1-gone']) })
    expect(result.issues).toEqual([{ kind: 'reused_deleted_id', id: 'u1-i-1' }])
    expect(result.canSave).toBe(false)
  })

  it('reports missing and unexpected translation keys as warnings and malformed keys as blockers', () => {
    const result = run(makePureDoc(), {
      translationTextsByKey: {
        en: JSON.stringify({ 'vocab:u1-v-1': 'Korea', 'vocab:u1-nope': 'x', 'prompt:u1-b02': 'Choose the right answer.' }),
        vi: JSON.stringify({
          'vocab:u1-v-1': 'Hàn Quốc',
          'vocab:u1-v-2': 'học sinh',
          'prompt:u1-b02': 'Hãy chọn đáp án đúng.',
          'item:u1-i-1': 'Kim Seo-yeon là người Hàn Quốc.',
          'not a key': 'x',
        }),
      },
    })
    expect(result.warnings).toEqual([
      { kind: 'translation_key_missing', lang: 'en', keys: 'itemPrompt:u1-b02:u1-i-1, vocab:u1-v-2', count: 2 },
      { kind: 'translation_key_unexpected', lang: 'en', keys: 'vocab:u1-nope', count: 1 },
    ])
    expect(result.issues).toEqual([{ kind: 'translation_key_malformed', lang: 'vi', keys: 'not a key' }])
    expect(result.canSave).toBe(false)
  })
})

describe('extractAudioTrackSlots and matchAudioFilesToSlots', () => {
  it('extracts unique track_key slots with first non-empty labels', () => {
    const slots = extractAudioTrackSlots(makePureDoc())
    expect(slots).toEqual([
      { track_key: 'cd1-track-05', label: 'CD1 Track 05' },
      { track_key: 'cd1-track-06', label: 'CD1 Track 06' },
    ])
  })

  it('matches dropped filenames case-insensitively on normalized stems', () => {
    expect(normalizeTrackStem('CD1_TRACK_05.mp3')).toBe('cd1-track-05')
    expect(normalizeTrackStem('cd1-track-05.MP3')).toBe('cd1-track-05')

    const fileA = new File(['a'], 'CD1_TRACK_05.mp3', { type: 'audio/mpeg' })
    const fileB = new File(['b'], 'cd1-track-06.mp3', { type: 'audio/mpeg' })
    const fileUnmatched = new File(['c'], 'bonus-99.mp3', { type: 'audio/mpeg' })

    const result = matchAudioFilesToSlots(
      [fileA, fileB, fileUnmatched],
      [{ trackKey: 'cd1-track-05' }, { trackKey: 'cd1-track-06' }],
    )

    expect(result.matched).toEqual([
      { trackKey: 'cd1-track-05', file: fileA },
      { trackKey: 'cd1-track-06', file: fileB },
    ])
    expect(result.unmatched).toEqual([fileUnmatched])
  })

  it('preserves dotted track keys without stripping their suffix when matching audio files', () => {
    const file5 = new File(['a'], 'unit1.track05.mp3', { type: 'audio/mpeg' })
    const file6 = new File(['b'], 'UNIT1.TRACK06.MP3', { type: 'audio/mpeg' })
    const result = matchAudioFilesToSlots(
      [file5, file6],
      [{ trackKey: 'unit1.track05' }, { trackKey: 'unit1.track06' }],
    )

    expect(result.matched).toEqual([
      { trackKey: 'unit1.track05', file: file5 },
      { trackKey: 'unit1.track06', file: file6 },
    ])
    expect(result.unmatched).toEqual([])
  })
})
