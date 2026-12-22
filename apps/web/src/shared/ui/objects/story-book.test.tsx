import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { StoryBook, StoryBookCaption } from './story-book'

describe('StoryBook uploaded cover, inset image, and error fallback', () => {
  it('renders an uploaded cover full-bleed with physical spine overlay, level badge, and accessible name', () => {
    const { container } = renderWithIntl(<StoryBook title="강릉행 기차표" titleLang="ko" level="Sơ cấp 2" image="/train.png" />)
    const book = screen.getByRole('img', { name: '강릉행 기차표' })
    const surface = container.querySelector('[data-slot="story-book-surface"]')!
    expect(book).toHaveClass('scheme-paper', '@container', 'text-object-foreground', 'overflow-visible')
    expect(surface).toHaveClass('bg-pillar-story', 'shadow-book')
    expect(book).toHaveAttribute('data-tone', 'story')
    expect(book).toHaveAttribute('data-object')
    expect(screen.queryByText('강릉행 기차표')).toBeNull()
    expect(screen.getByText('Sơ cấp 2')).toBeInTheDocument()
    expect(container.querySelector('.book-cover-spine-overlay')).not.toBeNull()
    const chip = container.querySelector('[data-chip]')!
    expect(chip).toHaveClass('bg-object/90', 'text-object-foreground', 'ring-object-edge')
    const img = container.querySelector('img')!
    expect(img).toHaveAttribute('alt', '')
    expect(img).toHaveClass('inset-0', 'size-full', 'object-cover')
  })

  it('renders imageStyle="inset" inside the binding art slot while keeping the title and level chip', () => {
    const { container } = renderWithIntl(<StoryBook binding="paperback" title="강릉행 기차표" titleLang="ko" level="Sơ cấp 2" image="/train-inset.png" imageStyle="inset" />)
    expect(screen.getByText('강릉행 기차표')).toBeInTheDocument()
    expect(screen.getByText('Sơ cấp 2')).toBeInTheDocument()
    const img = container.querySelector('img')!
    expect(img).toHaveAttribute('src', '/train-inset.png')
    expect(img).toHaveClass('object-contain')
  })

  it('ignores blank image URLs and falls back to binding art on image load error, retrying on a new URL', () => {
    const { container, rerender } = renderWithIntl(<StoryBook binding="tome" title="노란 우산" titleLang="ko" level="Sơ cấp 1" image="   " />)
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByText('노란 우산')).toBeInTheDocument()

    rerender(<StoryBook binding="tome" title="노란 우산" titleLang="ko" level="Sơ cấp 1" image="/broken.png" />)
    const broken = container.querySelector('img')!
    fireEvent.error(broken)
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByText('노란 우산')).toBeInTheDocument()

    rerender(<StoryBook binding="tome" title="노란 우산" titleLang="ko" level="Sơ cấp 1" image="/fixed.png" />)
    expect(container.querySelector('img')).toHaveAttribute('src', '/fixed.png')
  })

  it('shows only the cover and picture at the head of a row (size="s")', () => {
    const { container } = renderWithIntl(<StoryBook title="노란 우산" titleLang="ko" level="Sơ cấp 1" size="s" image="/umbrella.png" />)
    expect(screen.queryByText('노란 우산')).toBeNull()
    expect(container.querySelector('[data-slot="story-book"]')).toHaveAttribute('aria-hidden', 'true')
  })
})

describe('StoryBook 4-tier Ebook covers (kind="book")', () => {
  it.each([
    ['Sơ cấp 1', 'beginner', 'book-tier-beginner'],
    ['초급 2', 'beginner', 'book-tier-beginner'],
    ['A2', 'beginner', 'book-tier-beginner'],
    ['Trung cấp 2', 'intermediate', 'book-tier-intermediate'],
    ['중급 1', 'intermediate', 'book-tier-intermediate'],
    ['B1', 'intermediate', 'book-tier-intermediate'],
    ['Cao cấp', 'advanced', 'book-tier-advanced'],
    ['고급', 'advanced', 'book-tier-advanced'],
    ['C1', 'advanced', 'book-tier-advanced'],
    ['TOPIK II', 'topik', 'book-tier-topik'],
    ['TOPIK2', 'topik', 'book-tier-topik'],
    ['Example sentences', 'default', 'book-tier-default'],
    ['', 'default', 'book-tier-default'],
  ] as const)('maps level "%s" to tier "%s" with class %s', (level, tier, tierClass) => {
    const { container } = renderWithIntl(<StoryBook kind="book" title="한국어 교재" titleLang="ko" level={level} />)
    const book = container.querySelector('[data-slot="story-book"]')!
    const surface = container.querySelector('[data-slot="story-book-surface"]')!
    expect(book).toHaveAttribute('data-kind', 'book')
    expect(book).toHaveAttribute('data-tier', tier)
    expect(book).toHaveClass('scheme-paper', '@container')
    expect(surface).toHaveClass(tierClass, 'book-edu-surface')
  })

  it('preserves tier classification when hideLevelChip hides the badge on a neutral title', () => {
    const { container } = renderWithIntl(<StoryBook kind="book" title="한국어" titleLang="ko" level="Sơ cấp 1" hideLevelChip seriesLabel="Tiếng Hàn tổng hợp" />)
    const book = container.querySelector('[data-slot="story-book"]')!
    const surface = container.querySelector('[data-slot="story-book-surface"]')!
    expect(book).toHaveAttribute('data-tier', 'beginner')
    expect(surface).toHaveClass('book-tier-beginner')
    expect(container.querySelector('[data-chip]')).toBeNull()
    expect(screen.getByText('Tiếng Hàn tổng hợp')).toBeInTheDocument()
  })
})

describe('StoryBook 6-style physical bindings & explicit CoverIllustration keys (kind="story")', () => {
  it.each([
    ['tome', '[data-slot="story-book-landscape"]'],
    ['paperback', '[data-slot="story-book-scene"]'],
    ['journal', '[data-slot="story-book-photo"]'],
    ['stab', '.book-bind-stab-waves'],
    ['obi', '.book-bind-obi-moon'],
    ['slipcase', '.book-bind-slipcase-inner'],
  ] as const)('renders explicit binding %s inside the @container wrapper with accessible title, level chip, and designed art', (binding, artSelector) => {
    const { container } = renderWithIntl(<StoryBook binding={binding} title="노란 우산" titleLang="ko" level="Trung cấp 2" />)
    const book = container.querySelector('[data-slot="story-book"]')!
    const surface = container.querySelector('[data-slot="story-book-surface"]')!
    expect(book).toHaveAttribute('data-kind', 'story')
    expect(book).toHaveAttribute('data-binding', binding)
    expect(book).toHaveClass('scheme-paper', '@container', 'overflow-visible')
    expect(book.contains(surface)).toBe(true)
    expect(container.querySelector(artSelector)).not.toBeNull()
    expect(container.querySelector('[data-chip]')).toHaveTextContent('Trung cấp 2')
    expect(screen.getByText('노란 우산')).toBeInTheDocument()
  })

  it('renders an explicit illustration.key via CoverIllustration on the same seed (including size="s") and lets uploaded image win', () => {
    const { container, rerender } = renderWithIntl(<StoryBook binding="journal" title="노란 우산" titleLang="ko" level="Sơ cấp 1" illustration={{ key: 5, seed: 'same-seed' }} />)
    expect(container.querySelector('[data-slot="cover-illustration"]')).toHaveAttribute('data-key', '5')

    rerender(<StoryBook binding="journal" title="노란 우산" titleLang="ko" level="Sơ cấp 1" illustration={{ key: 28, seed: 'same-seed' }} />)
    expect(container.querySelector('[data-slot="cover-illustration"]')).toHaveAttribute('data-key', '28')

    rerender(<StoryBook binding="journal" title="노란 우산" titleLang="ko" level="Sơ cấp 1" size="s" illustration={{ key: 12, seed: 'same-seed' }} />)
    expect(container.querySelector('[data-slot="cover-illustration"]')).toHaveAttribute('data-key', '12')

    rerender(<StoryBook binding="journal" title="노란 우산" titleLang="ko" level="Sơ cấp 1" image="/cover.png" illustration={{ key: 12, seed: 'same-seed' }} />)
    expect(container.querySelector('[data-slot="cover-illustration"]')).toBeNull()
    expect(container.querySelector('img')).toHaveAttribute('src', '/cover.png')
  })

  it('deterministically assigns a stable binding from seed when binding is omitted', () => {
    const first = renderWithIntl(<StoryBook title="Thần Điêu Hiệp Lữ" titleLang="vi" level="" illustration={{ seed: 'story-seed-alpha' }} />)
    const binding = first.container.querySelector('[data-slot="story-book"]')?.getAttribute('data-binding')
    expect(binding).toBeTruthy()
    expect(first.container.querySelector('[data-chip]')).toBeNull()
    expect(screen.getByText('Thần Điêu Hiệp Lữ')).toHaveClass('line-clamp-3')
    first.unmount()

    const second = renderWithIntl(<StoryBook title="Thần Điêu Hiệp Lữ" titleLang="vi" level="" illustration={{ seed: 'story-seed-alpha' }} />)
    expect(second.container.querySelector('[data-slot="story-book"]')).toHaveAttribute('data-binding', binding)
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

  it('shows only the line, with no bar, before the story is started and reserves 6px track room', () => {
    const started = renderWithIntl(<StoryBookCaption title="a" progressLabel="Chương 3 trên 12" progressPercent={25} />)
    const bar = started.getByRole('progressbar')
    const track = bar.querySelector('[data-slot="progress-track"]')
    started.unmount()
    const fresh = renderWithIntl(<StoryBookCaption title="b" titleLang="ko" progressLabel="15 chương" />)
    expect(fresh.getByText('b')).toHaveAttribute('lang', 'ko')
    expect(fresh.getByText('b')).toHaveClass('line-clamp-2', 'min-h-2-lines', 'break-keep')
    const room = fresh.container.querySelector('[data-slot="progress-track-room"]')
    expect(room).not.toBeNull()
    expect(room).toHaveAttribute('aria-hidden', 'true')
    expect(room).toHaveClass('invisible', 'h-1.5', 'w-full')
    expect(track).toHaveClass('h-1.5', 'w-full')
    expect(fresh.queryByRole('progressbar')).toBeNull()
    expect(fresh.getByText('15 chương')).toHaveClass('truncate')
  })
})
