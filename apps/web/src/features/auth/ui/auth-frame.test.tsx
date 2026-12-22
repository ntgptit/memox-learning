import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { AuthFrame, AuthHeading } from './auth-frame'

describe('AuthFrame (SCR-S-AUTH-LAYOUT, ST-S-AUTH-LAYOUT-FRAME)', () => {
  it('names the app, says what is inside, lists the four pillars and holds the form', () => {
    const { container } = renderWithIntl(
      <AuthFrame>
        <AuthHeading title="Đăng nhập" />
      </AuthFrame>,
    )
    assertScreenContracts(container)
    expect(screen.getByRole('img', { name: 'MemoX' })).toBeInTheDocument()
    expect(screen.getByText('Từ vựng, đề thi, truyện và lớp học ở cùng một nơi.')).toBeInTheDocument()
    const chips = screen.getByRole('list', { name: 'Trong MemoX có' })
    expect(within(chips).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Thẻ ôn đúng lúc', 'Làm bài thi TOPIK', 'Truyện dịch song song', 'Lớp học'])
    expect(screen.getByRole('heading', { level: 1, name: 'Đăng nhập' })).toBeInTheDocument()
  })

  it('draws the desk as a decorative picture with one object of each pillar and a chip for each, and no flower title', () => {
    const { container } = renderWithIntl(<AuthFrame>form</AuthFrame>)
    const desk = container.querySelector('[data-part="authbox/authl/deskbox/desk"]')
    expect(desk).toHaveAttribute('aria-hidden', 'true')
    for (const slot of ['exam-paper', 'story-book', 'study-card', 'class-ticket']) expect(desk?.querySelector(`[data-slot="${slot}"]`)).not.toBeNull()
    for (const pin of ['Thẻ ôn đúng lúc', 'Làm bài thi TOPIK', 'Truyện dịch song song', 'Lớp học']) expect(desk).toHaveTextContent(pin)
    expect(desk).toHaveTextContent('강릉행 기차표')
    expect(desk).not.toHaveTextContent('벚꽃')
  })
})
