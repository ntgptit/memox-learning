import { render, screen } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { describe, expect, it } from 'vitest'

import { MESSAGES } from '@/l10n/messages'

import type { ExamSkillGraph } from '../domain/skill-graph'

import { ExamSkillRadar } from './exam-skill-radar'

const SAMPLE_GRAPH: ExamSkillGraph = {
  axes: [
    { id: 'listening', value: 82, hasData: true, sampleSize: 10 },
    { id: 'reading', value: 64, hasData: true, sampleSize: 10 },
    { id: 'accuracy', value: 73, hasData: true, sampleSize: 20 },
    { id: 'pacing', value: 78, hasData: true, sampleSize: 12 },
    { id: 'mastery', value: 0, hasData: false, sampleSize: 0 },
  ],
  overall: 74,
  strongest: 'listening',
  weakest: 'reading',
}

describe('ExamSkillRadar', () => {
  it('renders the 5-axis SVG radar, accessible score list, and strongest/weakest callouts', () => {
    const { container } = render(
      <IntlProvider locale="vi" messages={MESSAGES.vi}>
        <ExamSkillRadar graph={SAMPLE_GRAPH} />
      </IntlProvider>,
    )

    expect(screen.getByRole('img', { name: 'Biểu đồ 5 kỹ năng' })).toBeInTheDocument()
    expect(container.querySelectorAll('svg polygon').length).toBeGreaterThanOrEqual(5)
    expect(screen.getByText('82%')).toBeInTheDocument()
    expect(screen.getByText('64%')).toBeInTheDocument()
    expect(screen.getByText('Chưa có dữ liệu')).toBeInTheDocument()
    expect(screen.getByText('Điểm mạnh nhất: Nghe hiểu')).toBeInTheDocument()
    expect(screen.getByText('Cần ưu tiên cải thiện: Đọc hiểu')).toBeInTheDocument()
    expect(container.querySelector('.bg-surface-tint')).toBeNull()
  })
})
