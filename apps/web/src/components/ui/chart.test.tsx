import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { renderWithIntl } from '../../../tests/render'
import { ChartContainer, ChartLegendContent, ChartTooltipContent } from './chart'

vi.mock('recharts', () => ({
  Tooltip: vi.fn(), Legend: vi.fn(), ResponsiveContainer: ({ children }: { children: ReactNode }) => children,
}))

const config = {
  cards: { label: 'Cards', color: 'blue' },
  time: { label: 'Time', theme: { light: 'red', dark: 'orange' }, icon: () => <span>Clock</span> },
  value: { label: 'Default' },
}
const chart = (child: ReactNode) => <ChartContainer id="stats" config={config}><div>{child}</div></ChartContainer>
const item = { graphicalItemId: 'cards', dataKey: 'cards', name: 'cards', value: 0, payload: { fill: 'green', series: 'time' } }

it('scopes both theme colors to the chart and omits empty styles', () => {
  const { container, rerender } = renderWithIntl(chart(null))
  const css = container.querySelector('style')?.textContent
  expect(css).toContain('chart-stats')
  expect(css).toContain('--color-time: orange')
  expect(css).toContain('--color-time: red')
  expect(css).toContain('--color-cards: blue')
  rerender(<ChartContainer config={{}}><div /></ChartContainer>)
  expect(container.querySelector('style')).toBeNull()
  expect(() => renderWithIntl(<ChartLegendContent />)).toThrow(/ChartContainer/)
})

it('hides inactive and empty tooltips and suppresses excluded series', () => {
  const { container, rerender, queryByText } = renderWithIntl(chart(<ChartTooltipContent active={false} payload={[item]} />))
  expect(queryByText('Cards')).toBeNull()
  rerender(chart(<ChartTooltipContent active payload={[]} />))
  expect(container.querySelector('span')).toBeNull()
  rerender(chart(<ChartTooltipContent active hideLabel payload={[item, { graphicalItemId: 'skip', type: 'none', name: 'excluded', value: 3 }]} />))
  expect(queryByText('0')).toBeInTheDocument()
  expect(queryByText('excluded')).toBeNull()
  expect(queryByText('Cards')).toBeInTheDocument()
})

it.each(['line', 'dashed', 'dot'] as const)('shows a %s indicator with the configured label', indicator => {
  const { getByText, container } = renderWithIntl(chart(<ChartTooltipContent active indicator={indicator} label="time" payload={[item]} />))
  expect(getByText('Time')).toBeInTheDocument()
  expect(container.querySelector('[style]')?.getAttribute('style')).toContain('green')
})

it('resolves nested series keys, falls back to raw names and supports formatters', () => {
  const { rerender, getByText, queryByText } = renderWithIntl(chart(
    <ChartTooltipContent active labelKey="series" nameKey="series" payload={[item]} />,
  ))
  expect(getByText('Clock')).toBeInTheDocument()
  expect(queryByText('Cards')).toBeNull()
  rerender(chart(<ChartTooltipContent active hideIndicator label="Week" payload={[{ graphicalItemId: 'unknown', name: 'Unknown', value: 'low' }, { graphicalItemId: 'c', dataKey: 'cards' }, { graphicalItemId: 'v' }]} />))
  for (const text of ['Week', 'Unknown', 'low', 'Cards', 'Default']) expect(getByText(text)).toBeInTheDocument()
  rerender(chart(<ChartTooltipContent active payload={[item]} labelFormatter={label => 'Series ' + label} formatter={value => 'Count ' + value} />))
  expect(getByText('Series Cards')).toBeInTheDocument()
  expect(getByText('Count 0')).toBeInTheDocument()
  rerender(chart(<ChartTooltipContent active color="blue" payload={[{ graphicalItemId: 'raw', name: 'unknown', value: 3 }]} />))
  expect(getByText('unknown')).toBeInTheDocument()
})

it('matches legend icons by key and respects hidden icons and series', () => {
  const { rerender, queryByText } = renderWithIntl(chart(<ChartLegendContent />))
  expect(queryByText('Time')).toBeNull()
  rerender(chart(<ChartLegendContent verticalAlign="top" payload={[{ dataKey: 'time', value: 'time' }, { value: 'cards', dataKey: 'cards', type: 'none' }, { value: 'value' }]} />))
  expect(queryByText('Clock')).toBeInTheDocument()
  expect(queryByText('Cards')).toBeNull()
  expect(queryByText('Default')).toBeInTheDocument()
  rerender(chart(<ChartLegendContent hideIcon nameKey="value" payload={[{ value: 'time' }]} />))
  expect(queryByText('Time')).toBeInTheDocument()
  expect(queryByText('Clock')).toBeNull()
})
