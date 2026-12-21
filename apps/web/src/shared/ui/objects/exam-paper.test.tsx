import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { ExamPaper, MiniSheet } from './exam-paper'

const SHEET = {
  format: 'TOPIK I',
  heading: '제102회 읽기',
  question: { number: '23', text: '다음을 읽고 (  )에 들어갈 말로 가장 알맞은 것을 고르십시오.' },
  options: ['가는데', '가려고', '가거나', '가더니'] as const,
  lang: 'ko',
  label: 'TOPIK I, câu 23',
}

describe('ExamPaper', () => {
  it('is one picture of the sheet, light in both modes, with the format, the sitting, the question and four answers in its language', () => {
    const { container } = renderWithIntl(<ExamPaper {...SHEET} selected={1} />)
    const paper = screen.getByRole('img', { name: 'TOPIK I, câu 23' })
    expect(paper).toHaveClass('scheme-paper')
    expect(paper).toHaveAttribute('data-object')
    expect(paper.querySelector('[lang="ko"]')).toHaveTextContent('제102회 읽기')
    for (const option of SHEET.options) expect(screen.getByText(option)).toBeInTheDocument()
    expect(container.querySelectorAll('[data-chosen]')).toHaveLength(1)
    expect(container.querySelector('[data-chosen]')).toHaveTextContent('2')
  })

  it('prints the passage when given, grey lines in its place when not, and the faded next question', () => {
    const { rerender } = renderWithIntl(<ExamPaper {...SHEET} passage="저는 주말마다 공원에 갑니다." next={{ number: '24', text: '다음 글의 내용과 같은 것을 고르십시오.' }} />)
    expect(screen.getByText('저는 주말마다 공원에 갑니다.')).toBeInTheDocument()
    expect(screen.getByText('다음 글의 내용과 같은 것을 고르십시오.')).toBeInTheDocument()
    rerender(<ExamPaper {...SHEET} />)
    expect(screen.queryByText('저는 주말마다 공원에 갑니다.')).toBeNull()
    expect(screen.queryByText('24.')).toBeNull()
  })
})

describe('ExamPaper, blank', () => {
  it('draws grey lines in place of the question and the answers when none is given, so a decorative sheet invents no question (24.2e review)', () => {
    const { container } = renderWithIntl(<ExamPaper format="TOPIK II" heading="Nghe · Đọc" lang="vi" label="Tờ đề TOPIK II" />)
    const paper = screen.getByRole('img', { name: 'Tờ đề TOPIK II' })
    expect(paper.querySelector('[lang="vi"]')).toHaveTextContent('Nghe · Đọc')
    expect(container.querySelectorAll('[data-blank-line]').length).toBeGreaterThanOrEqual(5)
    expect(paper.querySelector('b')).toBeNull()
    expect(container.querySelectorAll('[data-chosen]')).toHaveLength(0)
  })

  it('draws grey lines in place of the format and the heading when neither is given, so a sheet beside its own title repeats no word (2026-12-12)', () => {
    renderWithIntl(<ExamPaper lang="vi" label="Tờ đề TOPIK II" />)
    const paper = screen.getByRole('img', { name: 'Tờ đề TOPIK II' })
    expect(paper).not.toHaveTextContent('TOPIK')
    expect(paper.querySelector('[data-slot="badge"]')).toBeNull()
    expect(paper.querySelectorAll('[data-blank-line]').length).toBeGreaterThanOrEqual(7)
  })
})

describe('ExamPaper, room for the sheets behind', () => {
  it('reserves room in its own box for the slanted sheets behind it (defect 2026-12-10-object-back-layers-spill-out)', () => {
    renderWithIntl(<ExamPaper {...SHEET} />)
    const paper = screen.getByRole('img', { name: 'TOPIK I, câu 23' })
    expect(paper).toHaveAttribute('data-reserve', 'stack')
    expect(paper.firstElementChild).toHaveClass('relative')
  })

  it('supports compact 1:1 sm size on the 4 px grid without CSS scale transforms (M31 Q31.1)', () => {
    const { container } = renderWithIntl(<ExamPaper size="sm" lang="vi" label="Tờ đề TOPIK II" />)
    const paper = screen.getByRole('img', { name: 'Tờ đề TOPIK II' })
    expect(paper).toHaveAttribute('data-size', 'sm')
    expect(paper).toHaveClass('pr-3', 'pb-5', 'pl-4')
    expect(paper.firstElementChild).toHaveClass('h-38', 'w-48')
    expect(container.querySelector('[data-slot="exam-paper-rule"]')).toHaveClass('mt-1.5', 'mb-2')
    expect(screen.getByText('4')).toHaveClass('size-5')
  })

  it('supports 1:1 xs size for mobile rows with exam header bar, double rule, blank lines and 4 crisp answer dots', () => {
    const { container } = renderWithIntl(<ExamPaper {...SHEET} size="xs" selected={2} />)
    const paper = screen.getByRole('img', { name: 'TOPIK I, câu 23' })
    expect(paper).toHaveAttribute('data-size', 'xs')
    expect(paper).toHaveAttribute('data-reserve', 'stack')
    expect(paper).toHaveClass('scheme-paper', 'pt-1', 'pr-2', 'pb-3', 'pl-3')
    expect(paper.firstElementChild).toHaveClass('h-22', 'w-26')
    expect(container.querySelector('[data-slot="exam-paper-header-bar"]')).not.toBeNull()
    expect(container.querySelector('[data-slot="exam-paper-rule"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-blank-line]').length).toBeGreaterThanOrEqual(6)
    const dots = container.querySelectorAll('[data-slot="exam-paper-dot"]')
    expect(dots).toHaveLength(4)
    expect(dots[2]).toHaveAttribute('data-chosen', '')
    expect(paper).not.toHaveTextContent('제102회 읽기')
    expect(paper).not.toHaveTextContent('가는데')
  })
})

describe('MiniSheet', () => {
  it('is a decorative tile in the exam pillar colour, in every context (M24 P4)', () => {
    const { container } = renderWithIntl(<MiniSheet />)
    const tile = container.querySelector('[data-slot="mini-sheet"]')
    expect(tile).toHaveAttribute('aria-hidden', 'true')
    expect(tile).toHaveClass('bg-pillar-exam')
  })
})
