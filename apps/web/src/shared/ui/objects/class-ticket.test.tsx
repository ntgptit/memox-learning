import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { ClassTicket } from './class-ticket'

describe('ClassTicket', () => {
  it('is light paper with the code on a mint stub, the name, the teacher line and the assignment', () => {
    const { container } = renderWithIntl(
      <ClassTicket code="2A" name="Lớp Sơ cấp 2A" meta="Cô Lan, 18 học viên" task={<span>Bài giao: Đề luyện tập 05</span>} />,
    )
    expect(container.querySelector('[data-object]')).toHaveClass('scheme-paper')
    expect(screen.getByText('2A').parentElement).toHaveClass('bg-pillar-class', 'border-dashed')
    expect(screen.getByText('Lớp Sơ cấp 2A')).toBeInTheDocument()
    expect(screen.getByText('Cô Lan, 18 học viên')).toBeInTheDocument()
    expect(screen.getByText('Bài giao: Đề luyện tập 05')).toBeInTheDocument()
  })

  it('masks the paper at the stub without painting over the ground', () => {
    const { container } = renderWithIntl(<ClassTicket code="T3" name="Luyện thi" meta="Thầy Minh" ground="muted" />)
    expect(container.querySelector('[data-object]')).toHaveClass('ticket-notches')
    expect(container.querySelector('[data-slot="class-ticket"] > [aria-hidden="true"]')).toBeNull()
  })

  it('leaves the assignment line out when there is none', () => {
    const { container } = renderWithIntl(<ClassTicket code="2A" name="Lớp" meta="Cô Lan" />)
    expect(container.querySelector('.border-t')).toBeNull()
  })
})
