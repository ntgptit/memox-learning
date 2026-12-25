import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import type { ArenaCertificateData } from '../domain/exam-arena'

import { ExamArenaCertificate } from './exam-arena-certificate'

const CERT: ArenaCertificateData = {
  eventTitle: 'Đấu trường TOPIK tháng 12',
  examTitle: 'TOPIK II · Đề mẫu',
  holderName: 'Nguyễn Minh',
  totalScore: 240,
  maxScore: 300,
  scorePercent: 80,
  rank: 4,
  participantCount: 50,
  percentile: { percentile: 92, topPercent: 8, band: 'top10' },
  issuedOn: '2026-12-16',
}

describe('ExamArenaCertificate', () => {
  it('renders certificate fields and copies achievement summary', async () => {
    const writeText = vi.fn(async () => undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })

    const { container } = renderWithIntl(<ExamArenaCertificate certificate={CERT} />)
    expect(screen.getByText('Đấu trường TOPIK tháng 12')).toBeInTheDocument()
    expect(screen.getByText('Nguyễn Minh')).toBeInTheDocument()
    expect(screen.getByText('240/300')).toBeInTheDocument()
    expect(screen.getByText('#4/50')).toBeInTheDocument()
    expect(screen.getByText('Top 8%')).toBeInTheDocument()
    expect(container.querySelector('[data-slot="section-surface"]')).toBeNull()
    expect(container.querySelector('.bg-surface-tint')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Sao chép thành tích' }))
    expect(writeText).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('Đã sao chép')).toBeInTheDocument()
  })

  it('triggers SVG Blob download and defers object URL revocation', () => {
    vi.useFakeTimers()
    const createObjectURL = vi.fn(() => 'blob:mock-cert')
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL })

    renderWithIntl(<ExamArenaCertificate certificate={{ ...CERT, holderName: null }} />)
    expect(screen.getByText('Thí sinh ẩn danh')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Tải chứng nhận (SVG)' }))
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(revokeObjectURL).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-cert')
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })
})
