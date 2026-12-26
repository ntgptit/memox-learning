import type { EbookAnswerState } from '../../src/core/renderer/index.ts'
import type { EbookChapterDocument } from '../../src/core/schema/index.ts'

const glossary = (blockId: string, terms: readonly string[]): EbookChapterDocument['pages'][number]['blocks'][number] => ({
  blockId,
  kind: 'glossary-box',
  payload: { entries: terms.map((term, idx) => ({ vocabId: `${blockId}-${String(idx + 1)}`, term })) },
})

/**
 * The parts of Core blocks the Sejong stylesheets hold on to and no other page of the harness draws: a glossary of two rows and
 * one of three, a part of a set whose pictures are cut out and whose answers are two short choices, and a dialogue whose example
 * line carries a picture beside its lines.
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
            {
              partId: 'w3-cut', kind: 'exercise-fill', prompt: '1. 그림을 보고 쓰세요.',
              payload: {
                columns: 2, wordBank: ['별', '달'],
                items: [{ itemId: 'w3-c1', sourceLabel: '1)', assetId: 'w3-star-cut', acceptedAnswers: ['별'] }, { itemId: 'w3-c2', sourceLabel: '2)', assetId: 'w3-moon-cut', acceptedAnswers: ['달'] }],
              },
            },
            {
              partId: 'w3-ox', kind: 'exercise-choice', prompt: '2. 맞으면 ○, 틀리면 ×를 고르세요.',
              payload: {
                items: [
                  { itemId: 'w3-o1', sourceLabel: '1)', prompt: '밤에는 별이 보여요.', options: [{ optionId: 'w3-o1-o', label: '○' }, { optionId: 'w3-o1-x', label: '×' }], correctOptionIds: ['w3-o1-o'] },
                  { itemId: 'w3-o2', sourceLabel: '2)', prompt: '낮에는 달이 밝아요.', options: [{ optionId: 'w3-o2-o', label: '○' }, { optionId: 'w3-o2-x', label: '×' }], correctOptionIds: ['w3-o2-x'] },
                ],
              },
            },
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
  'w3-set:w3-c1': { value: { kind: 'text', value: '오답' }, exerciseVersion: 1, checked: true },
  'w3-set:w3-o1': { value: { kind: 'choice', optionIds: ['w3-o1-x'] }, exerciseVersion: 1, checked: true },
}
