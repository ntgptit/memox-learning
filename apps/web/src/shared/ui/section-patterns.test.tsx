import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { BentoGrid, BentoGridItem, SectionHeading } from './section-patterns'

describe('SectionHeading', () => {
  it('renders title, optional description, tools, and more link with data-part hooks', () => {
    const { container } = render(
      <SectionHeading
        id="decks-heading"
        part="sec/sh"
        title="Bộ thẻ đang học"
        description="Gợi ý ôn theo lịch"
        tools={<button type="button">Tạo bộ</button>}
        more={<a href="/decks">Tất cả</a>}
      />,
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Bộ thẻ đang học' })).toHaveAttribute('data-part', 'sec/sh/h2')
    expect(screen.getByText('Gợi ý ôn theo lịch')).toHaveAttribute('data-part', 'sec/sh/meta')
    expect(container.querySelector('[data-part="sec/sh"]')).toHaveAttribute('data-slot', 'section-heading')
    expect(screen.getByRole('button', { name: 'Tạo bộ' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Tất cả' })).toBeInTheDocument()
  })
})

describe('BentoGrid', () => {
  it('stretches row cards equally and attaches @container min-w-0 to items', () => {
    const { container } = render(
      <BentoGrid as="ul" columns={3} stretchOddLast part="g4">
        <BentoGridItem as="li">One</BentoGridItem>
        <BentoGridItem as="li" spanFull>Two</BentoGridItem>
      </BentoGrid>,
    )
    const grid = container.querySelector('[data-slot="bento-grid"]')!
    expect(grid).toHaveAttribute('data-part', 'g4')
    expect(grid).toHaveClass('grid', 'items-stretch', 'lg:grid-cols-3', 'lg:*:last:odd:col-span-2')
    const items = container.querySelectorAll('[data-slot="bento-grid-item"]')
    expect(items[0]).toHaveClass('@container', 'min-w-0')
    expect(items[1]).toHaveClass('@container', 'min-w-0', 'lg:col-span-2')
  })
})
