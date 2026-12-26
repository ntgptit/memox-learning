import type { EbookAnswerState } from '../../src/core/renderer/index.ts'
import type { EbookChapterDocument } from '../../src/core/schema/index.ts'

function barOption(optionId: string, label: string, values: readonly number[]) {
  return {
    optionId,
    label,
    chart: {
      chartType: 'bar' as const,
      title: '동아리 회원 수',
      unit: '명',
      categories: [
        { categoryId: 'y1', label: '2024' },
        { categoryId: 'y2', label: '2025' },
      ],
      series: [{ seriesId: 'n', label: '회원', values: [...values] }],
    },
  }
}

/** What the showcase chapter never shows: a text choice and a picture choice with one option already picked (TOPIK_LAYOUT_ANSWERS). */
export const TOPIK_LAYOUT_PAGES: EbookChapterDocument['pages'] = [
  {
    pageId: 'tr-lay-states',
    pageOrder: 1,
    pageLabel: 'S',
    pageKind: 'exercise',
    blocks: [
      {
        kind: 'exercise-choice',
        blockId: 'trl-text',
        exerciseVersion: 1,
        payload: {
          items: [
            {
              itemId: 'trl-t1',
              prompt: '알맞은 것을 고르십시오.',
              options: [
                { optionId: 'a', label: '① 도서관에 갑니다' },
                { optionId: 'b', label: '② 공원에 갑니다' },
                { optionId: 'c', label: '③ 시장에 갑니다' },
                { optionId: 'd', label: '④ 학교에 갑니다' },
              ],
              correctOptionIds: ['b'],
            },
          ],
        },
      },
      {
        kind: 'exercise-choice',
        blockId: 'trl-chart',
        exerciseVersion: 1,
        payload: {
          items: [
            {
              itemId: 'trl-c1',
              prompt: '알맞은 그래프를 고르십시오.',
              options: [barOption('o1', '①', [10, 20]), barOption('o2', '②', [20, 10]), barOption('o3', '③', [15, 15]), barOption('o4', '④', [5, 30])],
              correctOptionIds: ['o2'],
            },
          ],
        },
      },
    ],
  },
]

export const TOPIK_LAYOUT_ANSWERS: Readonly<Record<string, EbookAnswerState>> = {
  'trl-text:trl-t1': { value: { kind: 'choice', optionIds: ['b'] }, exerciseVersion: 1, checked: false },
  'trl-chart:trl-c1': { value: { kind: 'choice', optionIds: ['o2'] }, exerciseVersion: 1, checked: false },
}
