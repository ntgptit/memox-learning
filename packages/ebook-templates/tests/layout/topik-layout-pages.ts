import type { EbookAnswerState } from '../../src/core/renderer/index.ts'
import type { EbookChapterDocument } from '../../src/core/schema/index.ts'

/**
 * What the showcase chapter never shows: a text choice and a picture choice with one option already picked (TOPIK_LAYOUT_ANSWERS).
 * The pictures are the grey boxes of layout-entry.tsx, not charts: a chart in an option settles on one of two widths from one load
 * to the next, which no picture can be compared across.
 */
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
        blockId: 'trl-picture',
        exerciseVersion: 1,
        payload: {
          items: [
            {
              itemId: 'trl-p1',
              prompt: '알맞은 그림을 고르십시오.',
              options: [
                { optionId: 'o1', label: '①', assetId: 'trl-picture-1' },
                { optionId: 'o2', label: '②', assetId: 'trl-picture-2' },
                { optionId: 'o3', label: '③', assetId: 'trl-picture-3' },
                { optionId: 'o4', label: '④', assetId: 'trl-picture-4' },
              ],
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
  'trl-picture:trl-p1': { value: { kind: 'choice', optionIds: ['o2'] }, exerciseVersion: 1, checked: false },
}
