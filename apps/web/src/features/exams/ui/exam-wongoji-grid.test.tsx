import { render, screen } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { describe, expect, it } from 'vitest'

import { MESSAGES } from '@/l10n/messages'

import { layoutWongoji } from '../domain/wongoji'

import { ExamWongojiGrid } from './exam-wongoji-grid'

describe('ExamWongojiGrid', () => {
  it('renders 20-column rows, row count markers, and optimal character-zone badge', () => {
    const body = '한국어 공부는 매일 조금씩 하면 실력이 크게 늘어난다. 특히 쓰기 연습은 원고지에 직접 써 보는 것이 좋다.'
    const sheet = layoutWongoji(body, { minChars: 30, maxChars: 120 })

    render(
      <IntlProvider locale="vi" messages={MESSAGES.vi}>
        <ExamWongojiGrid sheet={sheet} />
      </IntlProvider>,
    )

    expect(screen.getByRole('region', { name: 'Lưới giấy viết nguyên cảo 20 ô mỗi dòng' })).toBeInTheDocument()
    expect(screen.getByText('Vùng điểm tối ưu')).toBeInTheDocument()
    expect(screen.getByText('20')).toBeInTheDocument()
    expect(screen.getByText('40')).toBeInTheDocument()
  })

  it('shows empty state hint when essay body is empty', () => {
    const sheet = layoutWongoji('', { minChars: 200, maxChars: 300 })

    render(
      <IntlProvider locale="vi" messages={MESSAGES.vi}>
        <ExamWongojiGrid sheet={sheet} />
      </IntlProvider>,
    )

    expect(screen.getByText('Ngắn')).toBeInTheDocument()
    expect(screen.getByText('Bắt đầu gõ bài viết để xem chữ hiển thị trên lưới ô vuông nguyên cảo.')).toBeInTheDocument()
  })
})
