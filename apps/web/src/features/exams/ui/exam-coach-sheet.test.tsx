import { fireEvent, render, screen } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { describe, expect, it, vi } from 'vitest'

import { MESSAGES } from '@/l10n/messages'

import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { CoachQuota } from '../data/exam-coach'
import type { CoachEntry } from '../hooks/use-exam-coach'

import { ExamCoachSheet } from './exam-coach-sheet'

const QUOTA: CoachQuota = {
  isPremium: false,
  coachWeeklyLimit: 5,
  writingWeeklyLimit: 2,
  coachUsed: 2,
  writingUsed: 0,
  coachRemaining: 3,
  writingRemaining: 2,
}

const READY_ENTRY: CoachEntry = {
  status: 'ready',
  explanation: {
    source: 'model',
    quota: QUOTA,
    payload: {
      whyWrong: 'Bạn nhầm giữa nghĩa gốc và nghĩa mở rộng của từ nối.',
      keyClue: 'Câu thứ hai có từ 그러나 báo hiệu sự đối lập.',
      studyTip: 'Gặp 그러나 hãy tìm đáp án mang ý ngược chiều.',
      vocabulary: [{ term: '그러나', meaning: 'tuy nhiên' }],
    },
  },
}

describe('ExamCoachSheet (SCR-C-EXAM-COACH)', () => {
  it('renders quota badge, 4 friendly cards, and saves vocabulary chips to SRS', async () => {
    const onSaveTerm = vi.fn()
    render(
      <IntlProvider locale="vi" messages={MESSAGES.vi}>
        <ExamCoachSheet
          open
          onOpenChange={vi.fn()}
          questionNumber={12}
          entry={READY_ENTRY}
          quota={QUOTA}
          online
          onRetry={vi.fn()}
          onSaveTerm={onSaveTerm}
        />
      </IntlProvider>,
    )

    expect(screen.getByText('Còn 3/5 lượt hỏi tuần này')).toBeInTheDocument()
    assertScreenContracts(screen.getByRole('dialog'))
    expect(screen.getByText('Bẫy bạn vừa mắc')).toBeInTheDocument()
    expect(screen.getByText('Dấu hiệu nhận biết trong đề')).toBeInTheDocument()
    expect(screen.getByText('Mẹo ghi nhớ nhanh')).toBeInTheDocument()
    expect(screen.getByText('Từ vựng cốt lõi')).toBeInTheDocument()

    const chip = screen.getByRole('button', { name: /그러나/ })
    fireEvent.click(chip)
    expect(onSaveTerm).toHaveBeenCalledWith('그러나', 'tuy nhiên')
  })

  it('shows encouraging quota exceeded copy and keeps retry button available', () => {
    const onRetry = vi.fn()
    render(
      <IntlProvider locale="vi" messages={MESSAGES.vi}>
        <ExamCoachSheet
          open
          onOpenChange={vi.fn()}
          questionNumber={4}
          entry={{ status: 'error', code: 'quota_exceeded' }}
          quota={{ ...QUOTA, coachRemaining: 0 }}
          online
          onRetry={onRetry}
        />
      </IntlProvider>,
    )

    expect(screen.getByText('Bạn đã dùng hết lượt hỏi tuần này')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('maps in_flight error code to friendly copy with retry button', () => {
    const onRetry = vi.fn()
    render(
      <IntlProvider locale="vi" messages={MESSAGES.vi}>
        <ExamCoachSheet
          open
          onOpenChange={vi.fn()}
          questionNumber={4}
          entry={{ status: 'error', code: 'in_flight' }}
          quota={QUOTA}
          online
          onRetry={onRetry}
        />
      </IntlProvider>,
    )

    expect(screen.getByText('Lời giải đang được tạo, vui lòng thử lại sau giây lát.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('renders retry button on transient error and triggers onRetry', () => {
    const onRetry = vi.fn()
    render(
      <IntlProvider locale="vi" messages={MESSAGES.vi}>
        <ExamCoachSheet
          open
          onOpenChange={vi.fn()}
          questionNumber={4}
          entry={{ status: 'error', code: 'unreachable' }}
          quota={QUOTA}
          online
          onRetry={onRetry}
        />
      </IntlProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
