import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import type { ExamGroup, ExamQuestion } from '../domain/exam-model'

import { ExamGroupBlock, ExamQuestionHead } from './exam-question'

const FORMAT = { code: 'f1', optionStyle: 'text', promptMode: 'shown', optionKind: 'text' } as const

function question(number: number, points: number): ExamQuestion {
  return { ref: `q${number}`, number, type: 'mcq', prompt: '알맞은 것을 고르십시오.', points, media: null, options: [], stemBoxes: [], optionColumns: 1 }
}

function group(questions: readonly ExamQuestion[], format: ExamGroup['format'] = FORMAT): ExamGroup {
  return { ref: 'g1', skill: 'reading', kind: 'none', body: '', media: null, audioStartMs: null, instruction: '※ [1～2] 다음을 읽고 물음에 답하십시오.', example: null, format, questions }
}

describe('points as the paper prints them', () => {
  it('keeps an hour range together inside a Korean passage', () => {
    renderWithIntl(<ExamGroupBlock group={{ ...group([]), kind: 'passage', body: '오전 10시～12시' }} mediaUrls={{}} />)
    expect(screen.getByText('10시～12시')).toHaveClass('whitespace-nowrap')
  })

  it('prints the shared points once after the lead-in and not on the question', () => {
    const shared = group([question(1, 3), question(2, 3)])
    renderWithIntl(
      <>
        <ExamGroupBlock group={shared} mediaUrls={{}} />
        <ExamQuestionHead step={{ group: shared, question: shared.questions[0]! }} mediaUrls={{}} />
      </>,
    )
    expect(screen.getByText(/다음을 읽고 물음에 답하십시오\./).closest('p, div')).toHaveTextContent('(각 3점)')
    expect(screen.queryByText('(3점)')).not.toBeInTheDocument()
  })

  it('marks the lead-in block itself as authored text, points included, so the wrap check finds the mark on the block it measures (24.2x)', () => {
    const { container } = renderWithIntl(<ExamGroupBlock group={group([question(1, 3), question(2, 3)])} mediaUrls={{}} />)
    const block = container.querySelector('p')
    expect(block).toHaveAttribute('data-free-name', '')
    expect(block).toHaveTextContent(/다음을 읽고 물음에 답하십시오\. \(각 3점\)/)
  })

  it('prints each question its own points when they differ', () => {
    const mixed = group([question(1, 2), question(2, 3)])
    renderWithIntl(
      <>
        <ExamGroupBlock group={mixed} mediaUrls={{}} />
        <ExamQuestionHead step={{ group: mixed, question: mixed.questions[1]! }} mediaUrls={{}} />
      </>,
    )
    expect(screen.queryByText(/각/)).not.toBeInTheDocument()
    expect(screen.getByText('(3점)')).toBeInTheDocument()
  })
})
