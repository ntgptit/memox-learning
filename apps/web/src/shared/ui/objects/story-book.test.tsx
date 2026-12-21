import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { StoryBook, StoryBookCaption } from './story-book'

describe('StoryBook', () => {
  it('renders an uploaded cover full-bleed without overlaid title text, keeping the level badge and accessible name', () => {
    const { container } = renderWithIntl(<StoryBook title="강릉행 기차표" titleLang="ko" level="Sơ cấp 2" image="/train.png" />)
    const book = screen.getByRole('img', { name: '강릉행 기차표' })
    expect(book).toHaveClass('bg-story-cover', 'text-book-ink', 'shadow-book')
    expect(book).not.toHaveClass('scheme-paper', 'bg-pillar-story')
    expect(book).toHaveAttribute('data-tone', 'story')
    expect(book).toHaveAttribute('data-object')
    expect(screen.queryByText('강릉행 기차표')).toBeNull()
    expect(screen.getByText('Sơ cấp 2')).toBeInTheDocument()
    const chip = container.querySelector('[data-chip]')!
    expect(chip).toHaveClass('bg-book-cover-bottom/85', 'text-book-ink', 'ring-book-chip-edge')
    expect(chip.className).not.toContain('bg-story-cover/')
    const img = container.querySelector('img')!
    expect(img).toHaveAttribute('alt', '')
    expect(img).toHaveClass('inset-0', 'size-full', 'object-cover')
    expect(img).not.toHaveClass('mix-blend-multiply')
  })

  it('shows only the cover and motif or picture at the head of a row', () => {
    const { container } = renderWithIntl(<StoryBook title="노란 우산" titleLang="ko" level="Sơ cấp 1" size="s" image="/umbrella.png" />)
    expect(screen.queryByText('노란 우산')).toBeNull()
    expect(container.querySelector('[data-slot="story-book"]')).toHaveAttribute('aria-hidden', 'true')
  })
})

describe('StoryBook editorial motif and level chip (M30 Architecture 1)', () => {
  it('draws a geometric StoryMotif when there is no uploaded cover at every size', () => {
    const { container } = renderWithIntl(
      <>
        <StoryBook title="노란 우산" titleLang="ko" level="Trung cấp 2" illustration={{ seed: 'story-1' }} />
        <StoryBook title="노란 우산" titleLang="ko" level="Trung cấp 1" size="s" illustration={{ key: 28, seed: 'story-1' }} />
      </>,
    )
    const motifs = container.querySelectorAll('[data-slot="story-motif"]')
    expect(motifs).toHaveLength(2)
    expect(motifs[1]).toHaveAttribute('data-key', '28')
    expect(container.querySelector('[data-slot="cover-illustration"]')).toBeNull()
    const chip = container.querySelector('[data-chip]')!
    expect(chip).toHaveTextContent('Trung cấp 2')
    expect(chip).toHaveClass('bg-book-chip', 'text-book-ink', 'text-balance', 'px-1.5')
  })

  it('omits the level chip when level is blank and gives the title 3 full lines', () => {
    const { container } = renderWithIntl(<StoryBook title="Thần Điêu Hiệp Lữ" titleLang="vi" level="" illustration={{ seed: 'story-2' }} />)
    expect(container.querySelector('[data-chip]')).toBeNull()
    expect(screen.getByText('Thần Điêu Hiệp Lữ')).toHaveClass('line-clamp-3')
    expect(container.querySelector('[data-slot="story-motif"]')).not.toBeNull()
  })

  it('keeps an uploaded cover over the geometric motif', () => {
    const { container } = renderWithIntl(<StoryBook title="t" titleLang="ko" level="l" image="/cover.png" illustration={{ key: 3, seed: 's' }} />)
    expect(container.querySelector('[data-slot="story-motif"]')).toBeNull()
    expect(container.querySelector('img')).not.toBeNull()
  })
})

describe('StoryBookCaption', () => {
  it('shows the reading progress as the peach bar once the story is started', () => {
    renderWithIntl(<StoryBookCaption title="Tấm vé đi Gangneung" progressLabel="Chương 3 trên 12" progressPercent={25} />)
    expect(screen.getByText('Tấm vé đi Gangneung')).toBeInTheDocument()
    const bar = screen.getByRole('progressbar', { name: 'Chương 3 trên 12' })
    expect(bar).toHaveAttribute('aria-valuenow', '25')
    expect(bar).toHaveAttribute('data-tone', 'story')
  })

  it('shows only the line, with no bar, before the story is started', () => {
    renderWithIntl(<StoryBookCaption title="Tiệm trà của bà" progressLabel="15 chương, trung cấp 1" />)
    expect(screen.getByText('15 chương, trung cấp 1')).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).toBeNull()
  })
})

describe('StoryBookCaption', () => {
  it('marks the title with its language when it is the story\'s own (SC35)', () => {
    renderWithIntl(<StoryBookCaption title="노란 우산" titleLang="ko" progressLabel="6 chương" />)
    expect(screen.getByText('노란 우산')).toHaveAttribute('lang', 'ko')
    expect(screen.getByText('노란 우산')).toHaveClass('break-keep')
  })
})

describe('StoryBookCaption in a row (M24 P7, owner 2026-12-11)', () => {
  it('keeps two lines for the title on both phone and desktop', () => {
    renderWithIntl(<StoryBookCaption title="노란 우산" progressLabel="6 chương" />)
    expect(screen.getByText('노란 우산')).toHaveClass('line-clamp-2', 'min-h-2-lines')
    expect(screen.getByText('노란 우산')).not.toHaveClass('md:truncate')
  })

  it('gives a story not started the same box as a started one: the label, the same gap, and the 6 px track kept but not drawn', () => {
    const started = renderWithIntl(<StoryBookCaption title="a" progressLabel="Chương 3 trên 12" progressPercent={25} />)
    const bar = started.getByRole('progressbar')
    const track = bar.querySelector('[data-slot="progress-track"]')
    started.unmount()
    const fresh = renderWithIntl(<StoryBookCaption title="b" progressLabel="15 chương" />)
    const room = fresh.container.querySelector('[data-slot="progress-track-room"]')
    expect(room).not.toBeNull()
    expect(room).toHaveAttribute('aria-hidden', 'true')
    expect(room).toHaveClass('invisible', 'h-1.5', 'w-full')
    expect(track).toHaveClass('h-1.5', 'w-full')
    expect(room?.parentElement).toHaveClass('mt-1', 'flex', 'flex-wrap', 'gap-2', 'type-meta')
    expect(bar).toHaveClass('mt-1', 'flex', 'flex-wrap', 'gap-2', 'type-meta')
    expect(fresh.queryByRole('progressbar')).toBeNull()
    expect(fresh.getByText('15 chương')).toHaveClass('truncate')
  })
})
