import { render, screen, within } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { describe, expect, it } from 'vitest'

import { MESSAGES } from '@/l10n/messages'

import { ExamWritingChart } from './exam-writing-chart'

function wrap(ui: React.ReactNode) {
  return (
    <IntlProvider locale="vi" messages={MESSAGES.vi}>
      {ui}
    </IntlProvider>
  )
}

describe('ExamWritingChart', () => {
  it('falls back to a verbatim key-value table when labels and values lengths mismatch and never invents 0', () => {
    render(wrap(<ExamWritingChart data={{ labels: ['A', 'B'], values: [42] }} />))

    const table = screen.getByRole('table')
    expect(within(table).getByText('labels')).toBeInTheDocument()
    expect(within(table).getByText('A, B')).toBeInTheDocument()
    expect(within(table).getByText('values')).toBeInTheDocument()
    expect(within(table).getByText('42')).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).toBeNull()
    expect(within(table).queryByText('0')).toBeNull()
  })

  it('always renders an accessible table preserving all column headers for array of objects', () => {
    render(
      wrap(
        <ExamWritingChart
          data={[
            { year: 2020, percent: 42 },
            { year: 2021, percent: 58 },
          ]}
        />,
      ),
    )

    const table = screen.getByRole('table')
    expect(within(table).getByRole('columnheader', { name: 'year' })).toBeInTheDocument()
    expect(within(table).getByRole('columnheader', { name: 'percent' })).toBeInTheDocument()
    expect(within(table).getByText('2020')).toBeInTheDocument()
    expect(within(table).getByText('42')).toBeInTheDocument()
    expect(within(table).getByText('2021')).toBeInTheDocument()
    expect(within(table).getByText('58')).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).toBeNull()
  })

  it('renders proportional bars for valid labels and finite values', () => {
    const { container } = render(wrap(<ExamWritingChart data={{ title: 'Tỉ lệ', unit: '%', labels: ['A', 'B'], values: [40, 60] }} />))

    expect(screen.getByRole('region', { name: 'Tỉ lệ' })).toBeInTheDocument()
    expect(container.querySelector('[data-slot="section-surface"]')).toBeNull()
    expect(container.querySelector('.bg-surface-tint')).toBeNull()
    expect(screen.getByRole('progressbar', { name: 'A' })).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'B' })).toBeInTheDocument()
    expect(screen.getByText('40%')).toBeInTheDocument()
    expect(screen.getByText('60%')).toBeInTheDocument()
  })
})
