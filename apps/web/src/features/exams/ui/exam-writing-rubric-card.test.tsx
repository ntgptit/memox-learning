import { fireEvent, render, screen } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { describe, expect, it } from 'vitest'

import { MESSAGES } from '@/l10n/messages'

import { evaluateWritingRubricLocal } from '../domain/writing-rubric'

import { ExamWritingRubricCard } from './exam-writing-rubric-card'

describe('ExamWritingRubricCard', () => {
  it('renders 4-criteria rubric, inline corrections, model sample tabs, and teacher feedback card', () => {
    const body = '현대 사회에서 독서는 매우 중요하다. 그러나 바쁜 일상 때문에 책을 읽기 어렵다.'
    const localRubric = evaluateWritingRubricLocal(body, { minChars: 40, maxChars: 200 })

    render(
      <IntlProvider locale="vi" messages={MESSAGES.vi}>
        <ExamWritingRubricCard
          localRubric={localRubric}
          aiRubric={null}
          corrections={[{ original: '책을 읽기 어렵다', revised: '독서하기 어렵다', reason: 'Tự nhiên hơn trong văn viết' }]}
          body={body}
          sampleBand5="Bài mẫu cấp 5"
          sampleBand6="Bài mẫu cấp 6"
          teacherScore={42}
          teacherFeedback="Bố cục rõ ràng, dùng từ nối tốt."
        />
      </IntlProvider>,
    )

    expect(screen.getByText('Nhận xét của Giáo viên')).toBeInTheDocument()
    expect(screen.getByText('42/50 điểm')).toBeInTheDocument()
    expect(screen.getByText('Bố cục rõ ràng, dùng từ nối tốt.')).toBeInTheDocument()
    expect(screen.getByText('Nội dung')).toBeInTheDocument()
    expect(screen.getByText('Mạch lạc')).toBeInTheDocument()
    expect(screen.getByText('Từ vựng & Ngữ pháp')).toBeInTheDocument()
    expect(screen.getByText('Chính tả & Trình bày')).toBeInTheDocument()
    expect(screen.getByText('독서하기 어렵다')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Bài mẫu Cấp 6' }))
    expect(screen.getByText('Bài mẫu cấp 6')).toBeInTheDocument()
  })
})
