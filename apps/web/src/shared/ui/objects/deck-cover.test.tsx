import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { DeckCover, DeckCoverCaption, DeckCoverThumb } from './deck-cover'

describe('DeckCover (3 semantic kinds: deck, folder, curated)', () => {
  it('renders a fanned 3-card stack by default (kind="deck") with CoverIllustration and zero word text', () => {
    const { container } = renderWithIntl(<DeckCover pair="KO → VI" illustration={{ key: 7, seed: 'deck-1' }} />)
    const cover = container.querySelector('[data-slot="deck-cover"]')!
    expect(cover).toHaveClass('scheme-paper', 'text-pillar-vocab-foreground')
    expect(cover).toHaveAttribute('data-kind', 'deck')
    expect(cover).toHaveAttribute('data-object')
    expect(cover.querySelector('.deck-fan-left')).toHaveClass('-rotate-8')
    expect(cover.querySelector('.deck-fan-right')).toHaveClass('rotate-7')
    expect(cover.querySelector('.deck-fan-front')).toHaveClass('transition-shadow')
    expect(screen.getByText('KO → VI')).toBeInTheDocument()
    expect(cover.querySelector('p')).toBeNull()
    const art = container.querySelector('[data-slot="cover-illustration"]')!
    expect(art).toHaveAttribute('data-key', '7')
    expect(art).toHaveAttribute('aria-hidden', 'true')
  })

  it('renders a properly layered tabbed folder (kind="folder") and a ruled index card + postage stamp (kind="curated")', () => {
    const { container, rerender } = renderWithIntl(<DeckCover kind="folder" pair="KO → VI" illustration={{ key: 3, seed: 'parent-1' }} />)
    const folder = container.querySelector('[data-slot="deck-cover"]')!
    expect(folder).toHaveAttribute('data-kind', 'folder')
    expect(folder.querySelector('[data-slot="deck-folder-tab"]')).toHaveClass('top-0')
    expect(folder.querySelector('[data-slot="deck-folder-back"]')).toHaveClass('top-3')
    expect(folder.querySelector('[data-slot="deck-folder-sheet"]')).toHaveClass('top-4.5')
    expect(folder.querySelector('.deck-folder-front')).toHaveClass('mt-6.5')

    rerender(<DeckCover kind="curated" pair="KO → VI" illustration={{ key: 5, seed: 'curated-1' }} />)
    const curated = container.querySelector('[data-slot="deck-cover"]')!
    expect(curated).toHaveAttribute('data-kind', 'curated')
    expect(curated.querySelector('.deck-index-clip')).not.toBeNull()
    expect(curated.querySelector('.deck-index-surface-lg')).toHaveClass('transition-shadow')
    expect(curated.querySelector('.deck-index-stamp')).toHaveClass('aspect-square')
  })

  it('draws an uploaded image, ignores blank URLs, and falls back to CoverIllustration on error with retry on src change', () => {
    const { container, rerender } = renderWithIntl(<DeckCover pair="KO → VI" image="   " illustration={{ key: 4, seed: 'deck-1' }} />)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('[data-slot="cover-illustration"]')).toHaveAttribute('data-key', '4')

    rerender(<DeckCover pair="KO → VI" image="/noodles.png" illustration={{ key: 4, seed: 'deck-1' }} />)
    const img = container.querySelector('img')!
    expect(img).toHaveAttribute('alt', '')
    expect(img).toHaveClass('object-contain')
    expect(container.querySelector('[data-slot="cover-illustration"]')).toBeNull()

    fireEvent.error(img)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('[data-slot="cover-illustration"]')).toHaveAttribute('data-key', '4')

    rerender(<DeckCover pair="KO → VI" image="/noodles-v2.png" illustration={{ key: 4, seed: 'deck-1' }} />)
    expect(container.querySelector('img')).toHaveAttribute('src', '/noodles-v2.png')
  })

  it('draws the hero cover larger for deck detail pages and supports dueBadge or reserveTopRow', () => {
    const { container, rerender } = renderWithIntl(<DeckCover size="hero" dueBadge="6 cần ôn" illustration={{ seed: 'deck-2' }} part="sec/g5/cvw" />)
    const cover = container.querySelector('[data-slot="deck-cover"]')!
    expect(cover).toHaveAttribute('data-size', 'hero')
    expect(cover).toHaveClass('scheme-paper', 'h-36', 'md:h-58')
    expect(container.querySelector('[data-part="sec/g5/cvw/cv/pr"]')).toBeNull()
    const due = container.querySelector('[data-part="sec/g5/cvw/cv/due"]')!
    expect(due).toHaveTextContent('6 cần ôn')
    expect(due).toHaveClass('bg-object/90', 'text-pillar-vocab-foreground', 'backdrop-blur-sm')

    rerender(<DeckCover reserveTopRow illustration={{ seed: 'deck-2' }} />)
    const topRow = container.querySelector('[data-slot="deck-cover-top"]')!
    expect(topRow).toHaveClass('min-h-6', 'md:min-h-6.5')
    expect(topRow.childElementCount).toBe(0)
  })
})

describe('DeckCoverThumb', () => {
  it.each([
    [0, '1'],
    [1, '2'],
    [49, '2'],
    [50, '3'],
    [undefined, '3'],
  ] as const)('maps cardCount=%s to %s cascade layer(s) with clear top reveal', (cardCount, layers) => {
    const { container } = renderWithIntl(<DeckCoverThumb cardCount={cardCount} illustration={{ key: 3, seed: 'd1' }} size="lg" />)
    const thumb = container.querySelector('[data-slot="deck-cover-thumb"]')!
    expect(thumb).toHaveClass('scheme-paper', 'size-16')
    expect(thumb).toHaveAttribute('data-kind', 'deck')
    expect(thumb).toHaveAttribute('data-layers', layers)
    expect(thumb).toHaveAttribute('aria-hidden', 'true')
    if (layers === '1') {
      expect(thumb.querySelector('.deck-cascade-near')).toBeNull()
      expect(thumb.querySelector('.deck-cascade-face')).toHaveClass('mt-0')
    } else if (layers === '2') {
      expect(thumb.querySelector('.deck-cascade-far')).toBeNull()
      expect(thumb.querySelector('.deck-cascade-near')).toHaveClass('top-0')
      expect(thumb.querySelector('.deck-cascade-face')).toHaveClass('mt-1.5')
    } else {
      expect(thumb.querySelector('.deck-cascade-far')).toHaveClass('top-0')
      expect(thumb.querySelector('.deck-cascade-near')).toHaveClass('top-1.25')
      expect(thumb.querySelector('.deck-cascade-face')).toHaveClass('mt-2.75')
    }
  })

  it('renders folder, curated, and image error fallback cleanly', () => {
    const { container, rerender } = renderWithIntl(<DeckCoverThumb kind="folder" illustration={{ seed: 'f1' }} size="lg" />)
    const folder = container.querySelector('[data-slot="deck-cover-thumb"]')!
    expect(folder).toHaveAttribute('data-kind', 'folder')
    expect(folder.querySelector('[data-slot="deck-folder-tab"]')).toHaveClass('top-0')
    expect(folder.querySelector('[data-slot="deck-folder-back"]')).toHaveClass('top-1.5')
    expect(folder.querySelector('[data-slot="deck-folder-sheet"]')).toHaveClass('top-2.5')
    expect(folder.querySelector('.deck-folder-front')).toHaveClass('mt-4')

    rerender(<DeckCoverThumb kind="curated" illustration={{ seed: 'c1' }} size="lg" />)
    const curated = container.querySelector('[data-slot="deck-cover-thumb"]')!
    expect(curated).toHaveAttribute('data-kind', 'curated')
    expect(curated.querySelector('.deck-index-clip')).toHaveClass('left-2.5')
    expect(curated.querySelector('.deck-index-stamp')).not.toBeNull()

    rerender(<DeckCoverThumb illustration={{ key: 6, seed: 'd1' }} image="/broken-thumb.png" size="lg" />)
    fireEvent.error(container.querySelector('img')!)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('[data-slot="cover-illustration"]')).toHaveAttribute('data-key', '6')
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
