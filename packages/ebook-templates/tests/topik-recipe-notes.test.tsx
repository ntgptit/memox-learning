import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { wrapCategoryLabel } from '../src/core/blocks/chart-vertical-layout.ts'
import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import type { EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'
import { explanationLines, recipeSteps } from '../src/volumes/topik/topik-2-recipe/model/recipe-lines.ts'

afterEach(cleanup)

const BOOK = 'topik/topik-2-recipe'

function makeHost(translations: Record<string, string>): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key) => key,
    controls: { Button: () => null, Input: () => null, Textarea: () => null },
    resolveMediaUrl: () => null,
    answers: {},
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation: true,
    translations,
  }
}

const DOC: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: BOOK,
  chapterAccent: 'primary',
  direction: 'ltr',
  pages: [
    {
      pageId: 'p1',
      pageOrder: 1,
      pageLabel: '1',
      side: 'left',
      pageKind: 'chapter-opener',
      blocks: [
        { blockId: 'h', kind: 'section-heading', payload: { badge: '7', title: '그래프', level: 1 } },
        { blockId: 'tip', kind: 'page-note', payload: { tone: 'tip', title: '황금 레시피', body: '① 첫째 줄.\n② 둘째 줄.' } },
        { blockId: 'ans', kind: 'page-note', payload: { tone: 'info', title: '해설', body: '정답은 ③번\n설명.\nTOPIK Ⅱ 〈52회 읽기 10번〉' } },
        { blockId: 'warn', kind: 'page-note', payload: { tone: 'warning', body: '단어를 먼저 보자!' } },
      ],
    },
  ],
} as EbookChapterDocument

describe('topik-2-recipe notes', () => {
  it('splits a recipe into numbered steps and pairs each Vietnamese line with its step', () => {
    const steps = recipeSteps('앞 문단.\n둘째 문단.\n① 첫째.\n② 둘째.\n– 가\n– 나', '도입 dịch.\n① một.\n② hai.')
    expect(steps).toEqual([
      { lines: ['앞 문단.', '둘째 문단.'], bullets: [], translation: ['도입 dịch.'] },
      { number: 1, lines: ['첫째.'], bullets: [], translation: ['một.'] },
      { number: 2, lines: ['둘째.'], bullets: ['가', '나'], translation: ['hai.'] },
    ])
  })

  it('marks the answer and the TOPIK source line of an explanation', () => {
    expect(explanationLines('정답은 ③번\n설명.\nTOPIK Ⅱ 〈52회〉').map((line) => line.kind)).toEqual(['answer', 'text', 'source'])
    expect(explanationLines('정답은 ③번')[0]).toMatchObject({ lead: '정답은 ', text: '③번' })
  })

  it('wraps a long category label of a compact chart at the space nearest the middle', () => {
    expect(wrapCategoryLabel('가나다라마 바사아자', 72)).toEqual(['가나다라마', '바사아자'])
    expect(wrapCategoryLabel('1시간 미만', 72)).toEqual(['1시간 미만'])
  })

  it('draws the print: Chapter label, one numbered pot per step with its translation, answer colour and source line', async () => {
    const volume = await loadVolumeDefinition(BOOK)
    if (!volume) throw new Error('volume not registered')
    const { container } = render(
      <EbookChapterRenderer document={DOC} host={makeHost({ 'note:tip': '① một.\n② hai.' })} volume={volume} mode="crafted" />,
    )
    expect(container.querySelector('.tr-chapter-triangle')?.textContent).toBe('Chapter')
    const steps = [...container.querySelectorAll('.tr-recipe-card ol > li')]
    expect(steps).toHaveLength(2)
    expect(steps.map((step) => step.querySelector('.tr-pot text')?.textContent)).toEqual(['1', '2'])
    expect(steps.map((step) => step.querySelector('.tr-recipe-vi')?.textContent)).toEqual(['một.', 'hai.'])
    expect(container.querySelector('.tr-haeseol .tr-answer')?.textContent).toBe('③번')
    expect(container.querySelector('.tr-source')?.textContent).toBe('TOPIK Ⅱ 〈52회 읽기 10번〉')
    expect(container.querySelector('.tr-vocab-hint .tr-vocab-pot')).not.toBeNull()
  })
})
