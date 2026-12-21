import { describe, expect, it } from 'vitest'

import { KOREAN_GENERAL_UNIT1_DOCUMENT } from '../fixtures/korean-general-book1-unit1.ts'
import { SAMPLE_CHAPTER_DOC } from '../fixtures/sample-chapter.ts'
import {
  AUTO_NUMBERED_BLOCK_KINDS,
  ebookChapterDocumentSchema,
  findDuplicateItemIndexIssues,
  leadingItemIndexPrefix,
  translationKey,
  type EbookBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'

function chapterWith(blocks: EbookBlock[]): EbookChapterDocument {
  const doc: EbookChapterDocument = {
    schemaVersion: 1,
    templateKey: 'korean-general/book-2',
    chapterAccent: 'primary',
    pages: [{ pageId: 'ix-p1', pageOrder: 1, pageLabel: '17', side: 'right', pageKind: 'exercise', blocks }],
  }
  expect(ebookChapterDocumentSchema.safeParse(doc).success).toBe(true)
  return doc
}

function choiceBlock(prompt: string, optionLabels: [string, string] = ['ⓐ 시계', 'ⓑ 가방']): EbookBlock {
  return {
    kind: 'exercise-choice',
    blockId: 'ix-choice',
    exerciseVersion: 1,
    payload: {
      items: [
        {
          itemId: 'ix-choice-1',
          prompt,
          options: [
            { optionId: 'ix-choice-1-a', label: optionLabels[0] },
            { optionId: 'ix-choice-1-b', label: optionLabels[1] },
          ],
          correctOptionIds: ['ix-choice-1-a'],
        },
      ],
    },
  }
}

function fillBlock(layout: 'sentences' | 'dialogue', firstText: string, contextText = '(1) 안녕하세요?'): EbookBlock {
  return {
    kind: 'exercise-fill',
    blockId: 'ix-fill',
    exerciseVersion: 1,
    payload: {
      layout,
      items: [
        { itemId: 'ix-fill-ctx', isContext: true, segments: [{ kind: 'text', text: contextText }] },
        {
          itemId: 'ix-fill-1',
          segments: [
            { kind: 'text', text: firstText },
            { kind: 'blank', blankId: 'ix-fill-1-b', acceptedAnswers: ['에'] },
          ],
        },
      ],
    },
  }
}

describe('leadingItemIndexPrefix', () => {
  it.each([
    ['(1) 사과', '(1)'],
    ['（2）사과', '（2）'],
    ['① 사과', '①'],
    ['⑳ 사과', '⑳'],
    ['1) 사과', '1)'],
    ['1. 사과', '1.'],
    ['  3) 사과', '3)'],
    ['[4] 사과', '[4]'],
  ])('flags %j', (text, prefix) => {
    expect(leadingItemIndexPrefix(text)).toBe(prefix)
  })

  it.each(['1시에 만나요', '2명이에요', '3층이에요', '1.5배', '2026년', 'ⓐ 시계', '가) 사과', '사과 (1)', ''])('accepts %j', (text) => {
    expect(leadingItemIndexPrefix(text)).toBeNull()
  })
})

describe('findDuplicateItemIndexIssues', () => {
  it('covers exactly the eight auto-numbered block kinds', () => {
    expect([...AUTO_NUMBERED_BLOCK_KINDS].sort()).toEqual(
      ['exercise-choice', 'exercise-fill', 'exercise-match', 'exercise-order', 'exercise-set', 'exercise-write', 'labeled-diagram', 'speaking-drill'],
    )
  })

  it('passes the shipped fixtures', () => {
    expect(findDuplicateItemIndexIssues(SAMPLE_CHAPTER_DOC)).toEqual([])
    expect(findDuplicateItemIndexIssues(KOREAN_GENERAL_UNIT1_DOCUMENT)).toEqual([])
  })

  it('flags "(1) " on an exercise-choice prompt with the exact path', () => {
    const issues = findDuplicateItemIndexIssues(chapterWith([choiceBlock('(1) 이것은 무엇입니까?')]))
    expect(issues).toEqual([
      {
        source: 'document',
        blockId: 'ix-choice',
        blockKind: 'exercise-choice',
        itemId: 'ix-choice-1',
        path: 'pages[0].blocks[0].payload.items[0].prompt',
        text: '(1) 이것은 무엇입니까?',
        prefix: '(1)',
      },
    ])
  })

  it('accepts option labels that keep their ⓐ/ⓑ badges', () => {
    expect(findDuplicateItemIndexIssues(chapterWith([choiceBlock('이것은 무엇입니까?', ['ⓐ 시계', 'ⓑ 1시'])]))).toEqual([])
  })

  it('flags "① " on the first text segment of a sentences exercise-fill but ignores isContext rows', () => {
    const issues = findDuplicateItemIndexIssues(chapterWith([fillBlock('sentences', '① 학교')]))
    expect(issues.map((issue) => [issue.itemId, issue.path, issue.prefix])).toEqual([
      ['ix-fill-1', 'pages[0].blocks[0].payload.items[1].segments[0].text', '①'],
    ])
  })

  it('ignores dialogue-layout exercise-fill because rows use speaker labels', () => {
    expect(findDuplicateItemIndexIssues(chapterWith([fillBlock('dialogue', '1) 학교')]))).toEqual([])
  })

  it('accepts counters such as 1시 and 2명 at the start of a fill item', () => {
    expect(findDuplicateItemIndexIssues(chapterWith([fillBlock('sentences', '1시')]))).toEqual([])
    expect(findDuplicateItemIndexIssues(chapterWith([fillBlock('sentences', '2명')]))).toEqual([])
  })

  it('flags promptBefore and prompt on single-blank fill items', () => {
    const block: EbookBlock = {
      kind: 'exercise-fill',
      blockId: 'ix-fill-single',
      exerciseVersion: 1,
      payload: {
        items: [{ itemId: 'ix-fs-1', prompt: '2. 보기', promptBefore: '1) 저는', acceptedAnswers: ['학생'] }],
      },
    }
    expect(findDuplicateItemIndexIssues(chapterWith([block])).map((issue) => issue.path)).toEqual([
      'pages[0].blocks[0].payload.items[0].prompt',
      'pages[0].blocks[0].payload.items[0].promptBefore',
    ])
  })

  it('flags match left items, order and write prompts, speaking cue chips and diagram hotspots', () => {
    const blocks: EbookBlock[] = [
      {
        kind: 'exercise-match',
        blockId: 'ix-match',
        exerciseVersion: 1,
        payload: {
          leftItems: [
            { itemId: 'ix-m-1', label: '(1) 사과' },
            { itemId: 'ix-m-2', label: '배' },
          ],
          rightOptions: [
            { optionId: 'ix-m-a', label: '1) apple' },
            { optionId: 'ix-m-b', label: 'pear' },
          ],
          pairs: [
            { itemId: 'ix-m-1', optionId: 'ix-m-a' },
            { itemId: 'ix-m-2', optionId: 'ix-m-b' },
          ],
        },
      },
      {
        kind: 'exercise-order',
        blockId: 'ix-order',
        exerciseVersion: 1,
        payload: {
          items: [
            {
              itemId: 'ix-o-1',
              prompt: '1. 순서',
              tokens: [
                { optionId: 'ix-o-1-a', text: '저는' },
                { optionId: 'ix-o-1-b', text: '학생입니다' },
              ],
              correctOrders: [['ix-o-1-a', 'ix-o-1-b']],
            },
          ],
        },
      },
      {
        kind: 'exercise-write',
        blockId: 'ix-write',
        exerciseVersion: 1,
        payload: { items: [{ itemId: 'ix-w-1', prompt: '② 자기소개' }] },
      },
      {
        kind: 'speaking-drill',
        blockId: 'ix-drill',
        payload: {
          modelLines: [{ lineId: 'ix-d-l1', text: '안녕하세요' }],
          cuePairs: [{ itemId: 'ix-d-1', chips: ['(3) 한국', '사람'] }],
        },
      },
      {
        kind: 'labeled-diagram',
        blockId: 'ix-diagram',
        payload: {
          assetId: 'b2-u01-diagram',
          alt: '교실',
          hotspots: [{ itemId: 'ix-h-1', label: '4) 칠판', x: 10, y: 20 }],
        },
      },
    ]
    const issues = findDuplicateItemIndexIssues(chapterWith(blocks))
    expect(issues.map((issue) => [issue.blockKind, issue.path, issue.prefix])).toEqual([
      ['exercise-match', 'pages[0].blocks[0].payload.leftItems[0].label', '(1)'],
      ['exercise-order', 'pages[0].blocks[1].payload.items[0].prompt', '1.'],
      ['exercise-write', 'pages[0].blocks[2].payload.items[0].prompt', '②'],
      ['speaking-drill', 'pages[0].blocks[3].payload.cuePairs[0].chips[0]', '(3)'],
      ['labeled-diagram', 'pages[0].blocks[4].payload.hotspots[0].label', '4)'],
    ])
  })

  it('ignores dialogue blocks and other non-numbered kinds', () => {
    const dialogue: EbookBlock = {
      kind: 'dialogue',
      blockId: 'ix-dialogue',
      payload: {
        speakers: [{ speakerId: 'ix-sp-a', name: '가' }],
        lines: [{ lineId: 'ix-dl-1', speakerId: 'ix-sp-a', text: '(1) 안녕하세요?' }],
      },
    }
    expect(findDuplicateItemIndexIssues(chapterWith([dialogue]))).toEqual([])
  })

  it('flags Vietnamese itemPrompt and item translations of numbered items only', () => {
    const doc = chapterWith([choiceBlock('이것은 무엇입니까?'), fillBlock('sentences', '학교')])
    const translations = {
      [translationKey.itemPrompt('ix-choice', 'ix-choice-1')]: '(1) Đây là cái gì?',
      [translationKey.item('ix-fill-1')]: '1) Trường học',
      [translationKey.item('ix-fill-ctx')]: '(1) Xin chào',
      [translationKey.prompt('ix-choice')]: '1. Chọn đáp án đúng',
    }
    const issues = findDuplicateItemIndexIssues(doc, translations)
    expect(issues.map((issue) => [issue.source, issue.itemId, issue.path, issue.prefix])).toEqual([
      ['translation', 'ix-choice-1', 'translations["itemPrompt:ix-choice:ix-choice-1"]', '(1)'],
      ['translation', 'ix-fill-1', 'translations["item:ix-fill-1"]', '1)'],
    ])
  })

  it('accepts clean Vietnamese translations', () => {
    const doc = chapterWith([choiceBlock('이것은 무엇입니까?')])
    expect(findDuplicateItemIndexIssues(doc, { [translationKey.itemPrompt('ix-choice', 'ix-choice-1')]: '1 giờ là mấy giờ?' })).toEqual([])
  })
})
