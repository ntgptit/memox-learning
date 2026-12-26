import type { EbookAnswerState } from '../../src/core/renderer/index.ts'
import type { EbookChapterDocument } from '../../src/core/schema/index.ts'

const glossary = (blockId: string, terms: readonly string[]): EbookChapterDocument['pages'][number]['blocks'][number] => ({
  blockId,
  kind: 'glossary-box',
  payload: { entries: terms.map((term, idx) => ({ vocabId: `${blockId}-${String(idx + 1)}`, term })) },
})

const yesNo = (itemId: string, sourceLabel: string, prompt: string, correct: 'o' | 'x') => ({
  itemId,
  sourceLabel,
  prompt,
  options: [{ optionId: `${itemId}-o`, label: '○' }, { optionId: `${itemId}-x`, label: '×' }],
  correctOptionIds: [`${itemId}-${correct}`],
})

/**
 * The parts of Core blocks the Sejong stylesheets hold on to and no other page of the harness draws: a glossary of two rows and
 * one of three, a part of a set whose answers are two short choices, and a dialogue whose example line carries a picture beside
 * its lines.
 */
export const SEJONG_LAYOUT_WAVE3_PAGES: EbookChapterDocument['pages'] = [
  {
    pageId: 'sj-lay-16',
    pageOrder: 16,
    pageLabel: '116',
    side: 'left',
    pageKind: 'reading',
    blocks: [
      glossary('w3-gl2', ['별빛', '달빛', '햇빛', '불빛']),
      glossary('w3-gl3', ['구름', '바람', '안개', '소나기', '무지개', '눈보라']),
      {
        blockId: 'w3-set', kind: 'exercise-set', exerciseVersion: 1,
        payload: {
          parts: [
            { partId: 'w3-ox', kind: 'exercise-choice', prompt: '1. 맞으면 ○, 틀리면 ×를 고르세요.', payload: { items: [yesNo('w3-o1', '1)', '밤에는 별이 보여요.', 'o'), yesNo('w3-o2', '2)', '낮에는 달이 밝아요.', 'x')] } },
            { partId: 'w3-ox2', kind: 'exercise-choice', prompt: '2. 맞으면 ○, 틀리면 ×를 고르세요.', payload: { items: [yesNo('w3-o3', '1)', '오늘은 날씨가 좋아요.', 'o')] } },
          ],
        },
      },
      {
        blockId: 'w3-dial', kind: 'exercise-fill', exerciseVersion: 1,
        payload: {
          prompt: '3. 보기와 같이 대화를 완성하세요.', layout: 'dialogue',
          items: [
            {
              itemId: 'w3-d0', isContext: true, assetId: 'thumb',
              lines: [{ lineId: 'w3-d0a', speaker: '가', segments: [{ kind: 'text', text: '밤에 무엇이 보여요?' }] }, { lineId: 'w3-d0b', speaker: '나', segments: [{ kind: 'text', text: '별이 보여요.' }] }],
            },
            {
              itemId: 'w3-d1', sourceLabel: '1)',
              lines: [
                { lineId: 'w3-d1a', speaker: '가', segments: [{ kind: 'text', text: '낮에 무엇이 보여요?' }] },
                { lineId: 'w3-d1b', speaker: '나', segments: [{ kind: 'blank', blankId: 'w3-d1b-b', acceptedAnswers: ['해'], size: 'm' }, { kind: 'text', text: '가 보여요.' }] },
              ],
            },
          ],
        },
      },
    ],
  },
]

export const SEJONG_LAYOUT_WAVE3_ANSWERS: Readonly<Record<string, EbookAnswerState>> = {
  'w3-set:w3-o1': { value: { kind: 'choice', optionIds: ['w3-o1-x'] }, exerciseVersion: 1, checked: true },
}

/**
 * A part of a set whose pictures are cut out, two to a row, with a word bank. It is not a page of the layout harness: at 640 px
 * and wider the number of such an item is set over the edge of its blank and leaves the blank once the answer is checked
 * (docs/defects/2026-12-26-ebook-sejong-cut-item-number-leaves-its-blank.yaml). The page that repairs it joins
 * SEJONG_LAYOUT_WAVE3_PAGES; until then tests/sejong-core-hooks.test.tsx draws it, so the selectors that hold on to it stay tested.
 */
export const SEJONG_CUT_ITEMS_PAGES: EbookChapterDocument['pages'] = [
  {
    pageId: 'sj-cut-01',
    pageOrder: 1,
    pageLabel: '117',
    side: 'right',
    pageKind: 'reading',
    blocks: [
      {
        blockId: 'w3-cut-set', kind: 'exercise-set', exerciseVersion: 1,
        payload: {
          parts: [
            {
              partId: 'w3-cut', kind: 'exercise-fill', prompt: '1. 그림을 보고 쓰세요.',
              payload: {
                columns: 2, wordBank: ['별', '달'],
                items: [{ itemId: 'w3-c1', sourceLabel: '1)', assetId: 'w3-star-cut', acceptedAnswers: ['별'] }, { itemId: 'w3-c2', sourceLabel: '2)', assetId: 'w3-moon-cut', acceptedAnswers: ['달'] }],
              },
            },
            { partId: 'w3-cut-ox', kind: 'exercise-choice', prompt: '2. 맞으면 ○, 틀리면 ×를 고르세요.', payload: { items: [yesNo('w3-co1', '1)', '밤에는 별이 보여요.', 'o')] } },
          ],
        },
      },
    ],
  },
]

export const SEJONG_CUT_ITEMS_ANSWERS: Readonly<Record<string, EbookAnswerState>> = {
  'w3-cut-set:w3-c1': { value: { kind: 'text', value: '오답' }, exerciseVersion: 1, checked: true },
}
