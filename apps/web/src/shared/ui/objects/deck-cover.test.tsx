import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { DeckCover, DeckCoverCaption, DeckCoverThumb } from './deck-cover'

describe('DeckCover (Obsidian Aurora zero-text cover)', () => {
  it('renders an obsidian stacked cover with full-bleed AuroraArtwork and zero word text on the cover', () => {
    const { container } = renderWithIntl(<DeckCover pair="KO → VI" illustration={{ key: 7, seed: 'deck-1' }} />)
    const cover = container.querySelector('[data-slot="deck-cover"]')!
    expect(cover).toHaveClass('deck-stack-vocab', 'text-obsidian-ink')
    expect(cover).not.toHaveClass('scheme-paper')
    expect(cover).toHaveAttribute('data-object')
    expect(screen.getByText('KO → VI')).toBeInTheDocument()
    expect(cover.querySelector('p')).toBeNull()
    const art = container.querySelector('[data-slot="aurora-artwork"]')!
    expect(art).toHaveAttribute('data-key', '7')
    expect(art).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('[data-slot="cover-illustration"]')).toBeNull()
  })

  it('draws an uploaded image without mix-blend-multiply and omits AuroraArtwork', () => {
    const { container } = renderWithIntl(<DeckCover pair="KO → VI" image="/noodles.png" illustration={{ seed: 'deck-1' }} />)
    const img = container.querySelector('img')!
    expect(img).toHaveAttribute('alt', '')
    expect(img).toHaveClass('object-contain')
    expect(img).not.toHaveClass('mix-blend-multiply')
    expect(container.querySelector('[data-slot="aurora-artwork"]')).toBeNull()
  })

  it('draws the hero cover larger for deck detail pages', () => {
    const { container } = renderWithIntl(<DeckCover size="hero" pair="KO → VI" illustration={{ seed: 'deck-1' }} />)
    const cover = container.querySelector('[data-slot="deck-cover"]')!
    expect(cover).toHaveAttribute('data-size', 'hero')
    expect(cover).toHaveClass('h-36', 'md:h-58')
    expect(cover.querySelector('[data-slot="aurora-artwork"]')).not.toBeNull()
  })

  it('renders a due badge pill on obsidian ground and supports hiding the pair chip or reserving the top row', () => {
    const { container, rerender } = renderWithIntl(<DeckCover dueBadge="6 cần ôn" illustration={{ seed: 'deck-2' }} part="sec/g5/cvw" />)
    expect(container.querySelector('[data-part="sec/g5/cvw/cv/pr"]')).toBeNull()
    const due = container.querySelector('[data-part="sec/g5/cvw/cv/due"]')!
    expect(due).toHaveTextContent('6 cần ôn')
    expect(due).toHaveClass('bg-obsidian-base/75', 'text-obsidian-ink', 'backdrop-blur-sm')
    rerender(<DeckCover reserveTopRow illustration={{ seed: 'deck-2' }} />)
    const topRow = container.querySelector('[data-slot="deck-cover-top"]')!
    expect(topRow).toHaveClass('min-h-6', 'md:min-h-6.5')
    expect(topRow.childElementCount).toBe(0)
  })
})

describe('DeckCoverThumb', () => {
  it('renders a zero-text Obsidian Aurora thumbnail at 56 px (md) or 64 px (lg), or an uploaded image', () => {
    const { container, rerender } = renderWithIntl(<DeckCoverThumb illustration={{ key: 3, seed: 'd1' }} />)
    const thumb = container.querySelector('[data-slot="deck-cover-thumb"]')!
    expect(thumb).toHaveClass('size-14', 'rounded-2xl', 'bg-obsidian-base')
    expect(thumb).not.toHaveClass('scheme-paper')
    expect(thumb).toHaveAttribute('aria-hidden', 'true')
    expect(thumb.querySelector('[data-slot="aurora-artwork"]')).toHaveAttribute('data-key', '3')
    expect(thumb.querySelector('[data-slot="cover-illustration"]')).toBeNull()

    rerender(<DeckCoverThumb illustration={{ seed: 'd1' }} size="lg" part="sec/g5/cvw/cv/co" />)
    expect(container.querySelector('[data-slot="deck-cover-thumb"]')).toHaveClass('size-16', 'rounded-2xl')
    expect(container.querySelector('[data-slot="deck-cover-thumb"]')).toHaveAttribute('data-part', 'sec/g5/cvw/cv/co')

    rerender(<DeckCoverThumb illustration={{ seed: 'd1' }} image="/deck.png" size="lg" />)
    const img = container.querySelector('img')!
    expect(img).toHaveAttribute('src', '/deck.png')
    expect(img).toHaveClass('object-cover')
    expect(container.querySelector('[data-slot="aurora-artwork"]')).toBeNull()
  })
})

describe('DeckCoverCaption', () => {
  it('names the deck, shows the screen\'s counts and "Đã thuộc N %" as a plain progress bar', () => {
    renderWithIntl(<DeckCoverCaption name="Món ăn Hàn Quốc" summary="12 thẻ, 6 cần ôn" learnedLabel="Đã thuộc 33%" learnedPercent={33} />)
    expect(screen.getByText('Món ăn Hàn Quốc')).toBeInTheDocument()
    expect(screen.getByText('12 thẻ, 6 cần ôn')).toBeInTheDocument()
    const bar = screen.getByRole('progressbar', { name: 'Đã thuộc 33%' })
    expect(bar).toHaveAttribute('aria-valuenow', '33')
    expect(bar).toHaveClass('type-meta')
  })

  it.each([
    [0, '0'],
    [100, '100'],
    [140, '100'],
  ])('keeps %s %% inside the bar (%s)', (percent, shown) => {
    renderWithIntl(<DeckCoverCaption name="Bộ" summary="" learnedLabel="Đã thuộc" learnedPercent={percent} />)
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', shown)
  })

  it('cuts the name to one line and keeps status as plain text with two-layer progress only when inProgressPercent exceeds learnedPercent', () => {
    const { container, rerender } = renderWithIntl(
      <DeckCoverCaption name="04. Bộ đã ẩn" summary="1 thẻ, 1 thẻ mới" status="Đã ẩn" summaryId="meta-4" learnedLabel="Đã thuộc 25%" learnedPercent={25} inProgressPercent={60} />,
    )
    expect(screen.getByText('04. Bộ đã ẩn')).toHaveClass('truncate')
    const line = container.querySelector('#meta-4')
    expect(line).toHaveTextContent('1 thẻ, 1 thẻ mới, Đã ẩn')
    expect(container.querySelector('[data-slot="badge"]')).toBeNull()
    const secondary = container.querySelector('[data-slot="progress-secondary"]')
    expect(secondary).not.toBeNull()
    expect(secondary).toHaveClass('bg-rail-fill-soft')
    rerender(<DeckCoverCaption name="04. Bộ đã ẩn" summary="1 thẻ" learnedLabel="Đã thuộc 60%" learnedPercent={60} inProgressPercent={60} />)
    expect(container.querySelector('[data-slot="progress-secondary"]')).toBeNull()
  })
})
