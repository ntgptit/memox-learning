import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'

import { ExamListRow, type ExamListItem } from './exam-list-row'

const item: ExamListItem = {
  examId: 'e1',
  title: 'TOPIK I kỳ 102',
  sections: [{ skill: 'reading', questionCount: 40, durationSeconds: 3600, maxScore: 100 }],
  questionCount: 40,
  features: { explanations: true, transcripts: false, vocabularyDeckId: null },
  myAttempts: 0,
  myBest: null,
  myOpenAttempts: 0,
}

describe('ExamListRow', () => {
  it.each([
    ['a chip', { myOpenAttempts: 1 }, 'Đang làm'],
    ['words', {}, 'Chưa làm'],
    ['a score', { myAttempts: 2, myBest: { score: 87, max: 100 } }, '2 lượt, cao nhất 87/100'],
  ] as const)('shows %s and optional feature summary on a flat row', async (_name, overrides, text) => {
    const { container } = await renderWithRouter(
      <ul>
        <ExamListRow item={{ ...item, ...overrides }} part="rows/row" withFeatures />
      </ul>,
    )
    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(screen.getByText(/Có lời giải/)).toBeInTheDocument()
    expect(container.querySelector('[data-slot="section-surface"]')).toBeNull()
  })
})
