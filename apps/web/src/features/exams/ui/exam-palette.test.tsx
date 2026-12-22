import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { ExamPalette, type PaletteCell } from './exam-palette'

const cell = (number: number, state: PaletteCell['state']): PaletteCell => ({ number, state, bookmarked: false })

function legend(): string[] {
  return screen.getAllByRole('listitem').filter((item) => item.closest('ul') !== null).map((item) => item.textContent ?? '')
}

describe('ExamPalette legend', () => {
  it('names only current, answered and marked while nothing is checked', () => {
    renderWithIntl(<ExamPalette cells={[cell(1, 'answered'), cell(2, 'empty')]} current={1} onJump={() => {}} />)
    expect(legend()).toEqual(['Đang làm', 'Đã làm', 'Đánh dấu'])
  })

  it('adds right and wrong once a question was checked during the attempt', () => {
    renderWithIntl(<ExamPalette cells={[cell(1, 'right'), cell(2, 'empty'), cell(3, 'wrong')]} current={1} onJump={() => {}} />)
    expect(legend()).toEqual(['Đang làm', 'Đã làm', 'Đúng', 'Sai', 'Đánh dấu'])
  })

  it('keeps the graded legend of the review', () => {
    renderWithIntl(<ExamPalette cells={[cell(1, 'right')]} current={0} onJump={() => {}} graded />)
    expect(legend()).toEqual(['Đúng', 'Sai', 'Bỏ trống', 'Đánh dấu'])
  })

  it('fits the columns to the box it sits in instead of a fixed ten', () => {
    const { container } = renderWithIntl(<ExamPalette cells={[cell(1, 'empty')]} current={0} onJump={() => {}} />)
    assertScreenContracts(container)
    expect(container.querySelector('ol')).toHaveClass('grid-cols-5', '@xs:grid-cols-6', '@md:grid-cols-10')
  })
})
