import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'

import { ExamListCard, type ExamListItem } from './exam-list-row'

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

describe('ExamListCard', () => {
  it.each([
    ['a chip', { myOpenAttempts: 1 }, 'Đang làm'],
    ['words', {}, 'Chưa làm'],
    ['a score', { myAttempts: 2, myBest: { score: 87, max: 100 } }, '2 lượt, cao nhất 87/100'],
  ] as const)('gives the last line the same height with %s, so two cards side by side stay level', async (_name, overrides, text) => {
    await renderWithRouter(
      <ul>
        <ExamListCard item={{ ...item, ...overrides }} />
      </ul>,
    )
    const holder = (await screen.findByText(text)).parentElement
    expect(holder).toHaveClass('min-h-7', 'items-center')
    expect(holder).not.toHaveClass('pt-3')
  })
})
