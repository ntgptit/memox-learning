import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { StudyCard, StudyCardDeck, StudyCardFooter, StudyCardHeader, StudyCardReading, StudyCardWord } from './study-card'

describe('StudyCard', () => {
  it('is light paper marked as an object, the word in its language and the card size, with two cards slanting behind it', () => {
    const { container } = renderWithIntl(
      <StudyCard size="hero">
        <StudyCardHeader>Món ăn Hàn Quốc</StudyCardHeader>
        <StudyCardWord lang="ko">국수</StudyCardWord>
        <StudyCardReading>guk-su</StudyCardReading>
        <StudyCardFooter>Bạn còn nhớ nghĩa không?</StudyCardFooter>
      </StudyCard>,
    )
    const card = container.querySelector('[data-slot="study-card"]')
    expect(card).toHaveClass('scheme-paper')
    expect(card).toHaveAttribute('data-object')
    expect(screen.getByText('국수')).toHaveAttribute('lang', 'ko')
    expect(screen.getByText('국수')).toHaveClass('type-card-word-hero', 'break-keep')
    expect(container.querySelectorAll('[data-slot="study-card-back"]')).toHaveLength(2)
    expect(screen.getByText('Món ăn Hàn Quốc')).toBeInTheDocument()
    expect(screen.getByText('guk-su')).toBeInTheDocument()
  })

  it('draws the word at the size of the card it sits on', () => {
    renderWithIntl(
      <>
        <StudyCard size="session">
          <StudyCardWord lang="ko">비빔밥</StudyCardWord>
        </StudyCard>
        <StudyCard size="small">
          <StudyCardWord lang="en">agenda</StudyCardWord>
        </StudyCard>
      </>,
    )
    expect(screen.getByText('비빔밥')).toHaveClass('type-card-word-session')
    expect(screen.getByText('agenda')).toHaveClass('type-card-word-small')
  })

  it('supports native 1:1 desktop stage sizing on the 4 px grid without CSS zoom (size stage)', () => {
    const { container } = renderWithIntl(
      <StudyCard size="stage">
        <StudyCardHeader>
          <StudyCardDeck>Món ăn</StudyCardDeck>
        </StudyCardHeader>
        <StudyCardWord lang="ko">국수</StudyCardWord>
      </StudyCard>,
    )
    const card = container.querySelector('[data-slot="study-card"]')!
    expect(card).toHaveAttribute('data-size', 'stage')
    expect(card.firstElementChild).toHaveClass('h-72', 'w-96')
    expect(container.querySelector('[data-slot="study-card-face"]')).toHaveClass('px-6', 'pt-6', 'pb-5', 'rounded-5xl')
  })

  it('supports compact 1:1 mobile slot sizing with top violet rule, centered crisp word and no micro-text (size compact)', () => {
    const { container } = renderWithIntl(
      <StudyCard size="compact">
        <StudyCardHeader>
          <StudyCardDeck>Món ăn Hàn Quốc</StudyCardDeck>
        </StudyCardHeader>
        <StudyCardWord lang="ko">국수</StudyCardWord>
        <StudyCardReading>guk-su</StudyCardReading>
        <StudyCardFooter>Bạn còn nhớ nghĩa không?</StudyCardFooter>
      </StudyCard>,
    )
    const card = container.querySelector('[data-slot="study-card"]')!
    expect(card).toHaveAttribute('data-size', 'compact')
    expect(card).toHaveClass('scheme-paper', 'pt-1', 'pr-3', 'pb-4', 'pl-3')
    expect(card.firstElementChild).toHaveClass('h-20', 'w-28')
    expect(container.querySelector('[data-slot="study-card-face"]')).toHaveClass('rounded-2xl', 'px-3', 'pt-4', 'pb-2')
    expect(container.querySelector('[data-slot="study-card-rule"]')).toHaveClass('top-3', 'bg-primary/70')
    expect(screen.getByText('국수')).toHaveClass('type-object-word', 'text-center', 'my-auto')
    expect(container.querySelector('[data-slot="study-card-header"]')).toBeNull()
    expect(container.querySelector('[data-slot="study-card-reading"]')).toBeNull()
    expect(container.querySelector('[data-slot="study-card-footer"]')).toBeNull()
  })

  it('draws the edge-to-edge violet rule inside StudyCardHeader flow and omits it when StudyCardHeader is absent so headerless cards never cut words', () => {
    const withHeader = renderWithIntl(
      <StudyCard size="hero">
        <StudyCardHeader>
          <StudyCardDeck>Món ăn</StudyCardDeck>
        </StudyCardHeader>
        <StudyCardWord lang="ko">국수</StudyCardWord>
      </StudyCard>,
    )
    const rule = withHeader.container.querySelector('[data-slot="study-card-rule"]')
    expect(rule).not.toBeNull()
    expect(rule).not.toHaveClass('absolute')
    expect(rule).toHaveClass('h-0.5', 'bg-primary/70', '-mx-5.5')
    const backs = withHeader.container.querySelectorAll('[data-slot="study-card-back"]')
    expect(backs[0]).toHaveClass('bg-object-stack-back', '-rotate-5')
    expect(backs[1]).toHaveClass('bg-object-stack-front', 'rotate-3')
    withHeader.unmount()

    const headerless = renderWithIntl(
      <StudyCard size="session">
        <StudyCardWord lang="de">Donaudampfschifffahrtsgesellschaft</StudyCardWord>
        <StudyCardReading>Tàu hơi nước sông Danube</StudyCardReading>
      </StudyCard>,
    )
    expect(headerless.container.querySelector('[data-slot="study-card-rule"]')).toBeNull()
    expect(screen.getByText('Donaudampfschifffahrtsgesellschaft')).toHaveClass('mt-auto', 'last:mb-auto')
  })

  it('supports shorter 1:1 laptop hero sizing while preserving header, word, reading and footer (size laptop)', () => {
    const { container } = renderWithIntl(
      <StudyCard size="laptop">
        <StudyCardHeader>
          <StudyCardDeck>Món ăn</StudyCardDeck>
        </StudyCardHeader>
        <StudyCardWord lang="ko">국수</StudyCardWord>
        <StudyCardReading>guk-su</StudyCardReading>
        <StudyCardFooter>Nhớ nghĩa không?</StudyCardFooter>
      </StudyCard>,
    )
    const card = container.querySelector('[data-slot="study-card"]')!
    expect(card).toHaveAttribute('data-size', 'laptop')
    expect(card).toHaveClass('pt-2', 'pr-4', 'pb-6', 'pl-4')
    expect(card.firstElementChild).toHaveClass('h-56', 'w-80')
    expect(container.querySelector('[data-slot="study-card-face"]')).toHaveClass('rounded-4xl', 'px-5', 'pt-5', 'pb-4')
    expect(container.querySelector('[data-slot="study-card-header"]')).toHaveClass('h-11')
    expect(screen.getByText('국수')).toHaveClass('mt-auto', 'text-center')
    expect(screen.getByText('guk-su')).toHaveClass('type-meta', 'text-center')
    expect(screen.getByText('Nhớ nghĩa không?')).toHaveClass('type-meta', 'justify-center', 'mt-auto')
    expect(screen.getByText('Nhớ nghĩa không?')).not.toHaveClass('justify-between')
  })

  it('is lower on a phone in a game that has options or a field under it (size game, 24.2d), and grows with long text instead of scrolling inside', () => {
    const { container } = renderWithIntl(
      <StudyCard size="game">
        <StudyCardHeader>Món ăn</StudyCardHeader>
        <StudyCardWord lang="ko">떡볶이</StudyCardWord>
      </StudyCard>,
    )
    const box = container.querySelector('[data-slot="study-card"] > div')
    expect(box).toHaveClass('min-h-44', 'tall:min-h-60', 'md:min-h-60')
    expect(container.querySelector('[data-slot="study-card-face"]')).toHaveClass('relative')
    expect(container.querySelector('[data-slot="study-card-face"]')).not.toHaveClass('absolute')
    expect(screen.getByText('떡볶이')).toHaveClass('type-card-word-session', 'mt-auto')
    expect(container.querySelector('[data-slot="study-card-header"]')).toHaveClass('h-11')
  })

  it.each(['hero', 'stage', 'laptop', 'session', 'game', 'small', 'compact'] as const)('puts the word in the middle of the card, across and down (size %s)', (size) => {
    renderWithIntl(
      <StudyCard size={size}>
        <StudyCardHeader>Món ăn</StudyCardHeader>
        <StudyCardWord lang="ko">국수</StudyCardWord>
        <StudyCardReading>guk-su</StudyCardReading>
        <StudyCardFooter>
          <span>Nhớ nghĩa không?</span>
        </StudyCardFooter>
      </StudyCard>,
    )
    const word = screen.getByText('국수')
    expect(word).toHaveClass('text-center')
    expect(word.className).toMatch(/(^| )(mt-auto|my-auto)( |$)/)
    if (size === 'compact') return
    expect(screen.getByText('guk-su')).toHaveClass('text-center', 'last:mb-auto')
    expect(screen.getByText('Nhớ nghĩa không?').parentElement).toHaveClass('mt-auto', '*:only:w-full', '*:only:text-center')
  })

  it('leaves the cards behind out when it lies flat', () => {
    const { container } = renderWithIntl(
      <StudyCard size="small" stacked={false}>
        <StudyCardWord lang="en">agenda</StudyCardWord>
      </StudyCard>,
    )
    expect(container.querySelectorAll('[data-slot="study-card-back"]')).toHaveLength(0)
  })

  it('keeps a long word on one line inside the card instead of widening the page', () => {
    renderWithIntl(
      <StudyCard size="hero">
        <StudyCardWord lang="de">Donaudampfschifffahrtsgesellschaftskapitän</StudyCardWord>
      </StudyCard>,
    )
    expect(screen.getByText('Donaudampfschifffahrtsgesellschaftskapitän')).toHaveClass('overflow-x-clip', 'text-ellipsis', 'whitespace-nowrap')
  })

  it('keeps the footer on one line, so a long question cuts instead of pushing the card taller than its fixed height (defect 2026-12-10-study-card-footer-wraps-over-reading)', () => {
    renderWithIntl(
      <StudyCard size="hero">
        <StudyCardFooter>
          <span className="truncate">Bạn còn nhớ nghĩa không?</span>
          <span>Lật thẻ</span>
        </StudyCardFooter>
      </StudyCard>,
    )
    const footer = screen.getByText('Lật thẻ').parentElement
    expect(footer).not.toHaveClass('flex-wrap')
    expect(footer).toHaveClass('*:min-w-0')
  })
  it('keeps the slanted cards behind inside its own box: the root reserves room for them, so they never cover the next block (defect 2026-12-10-object-back-layers-spill-out)', () => {
    const { container } = renderWithIntl(
      <>
        <StudyCard size="hero">
          <StudyCardWord lang="ko">국수</StudyCardWord>
        </StudyCard>
        <StudyCard size="small" stacked={false}>
          <StudyCardWord lang="ko">국수</StudyCardWord>
        </StudyCard>
      </>,
    )
    const [stacked, flat] = [...container.querySelectorAll('[data-slot="study-card"]')]
    expect(stacked).toHaveAttribute('data-reserve', 'stack')
    expect(stacked?.querySelector('[data-slot="study-card-back"]')?.parentElement).not.toBe(stacked)
    expect(flat).not.toHaveAttribute('data-reserve')
  })
  it('keeps the header line one fixed height with or without the speak button, so the word sits the same distance under the rule (defect 2026-12-10-study-card-word-touches-rule-without-speak-button)', () => {
    renderWithIntl(
      <StudyCard size="hero">
        <StudyCardHeader>
          <StudyCardDeck>Món ăn</StudyCardDeck>
        </StudyCardHeader>
      </StudyCard>,
    )
    const header = screen.getByText('Món ăn').closest('[data-slot="study-card-header"]')
    expect(header).toHaveClass('h-11', 'shrink-0')
  })
  it('gives the small card the 34 px header of its speak picture, so the word, the reading and the footer still fit its 176 px', () => {
    renderWithIntl(
      <StudyCard size="small">
        <StudyCardHeader>
          <StudyCardDeck>Món ăn</StudyCardDeck>
        </StudyCardHeader>
      </StudyCard>,
    )
    expect(screen.getByText('Món ăn').closest('[data-slot="study-card-header"]')).toHaveClass('h-8.5')
  })
  it('writes the small card\'s reading and footer smaller (kit.css .fc.sm: 15 and 13 px), so they fit its 176 px instead of the footer cutting the reading', () => {
    renderWithIntl(
      <>
        <StudyCard size="small">
          <StudyCardReading>guk-su</StudyCardReading>
          <StudyCardFooter>Nhớ nghĩa không?</StudyCardFooter>
        </StudyCard>
        <StudyCard size="hero">
          <StudyCardReading>bi-bim-bap</StudyCardReading>
          <StudyCardFooter>Bạn còn nhớ nghĩa không?</StudyCardFooter>
        </StudyCard>
      </>,
    )
    expect(screen.getByText('guk-su')).toHaveClass('type-meta')
    expect(screen.getByText('guk-su')).not.toHaveClass('type-body')
    expect(screen.getByText('Nhớ nghĩa không?')).toHaveClass('type-meta')
    expect(screen.getByText('bi-bim-bap')).toHaveClass('type-body')
    expect(screen.getByText('Bạn còn nhớ nghĩa không?')).toHaveClass('type-body')
  })
  it('names the deck on one line in its chip, cutting a long name with the full name as its title (concept: one line)', () => {
    const long = 'Từ vựng TOPIK II chủ đề kinh tế, xã hội và văn hoá nâng cao'
    renderWithIntl(
      <StudyCard size="hero">
        <StudyCardHeader>
          <StudyCardDeck>{long}</StudyCardDeck>
        </StudyCardHeader>
      </StudyCard>,
    )
    const name = screen.getByText(long)
    expect(name).toHaveClass('truncate')
    expect(name.closest('[data-slot="badge"]')).toHaveAttribute('title', long)
    expect(name.closest('[data-slot="badge"]')).toHaveClass('min-w-0', 'shrink')
    expect(name.closest('[data-slot="badge"]')).toHaveClass('bg-pillar-vocab', 'text-pillar-vocab-foreground')
  })
})

describe('StudyCardWord fits its word to the card (defect 2026-12-10-study-card-word-cut-on-desktop)', () => {
  afterEach(() => vi.restoreAllMocks())

  function measureLikeABrowser() {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(412)
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return (this.textContent ?? '').length * 0.6 * Number.parseFloat(this.style.fontSize || '16')
    })
  }

  it('keeps a short word at the card size', () => {
    measureLikeABrowser()
    renderWithIntl(
      <StudyCard size="hero">
        <StudyCardWord lang="ko">국수</StudyCardWord>
      </StudyCard>,
    )
    expect(Number.parseFloat(screen.getByText('국수').style.fontSize)).toBeGreaterThanOrEqual(44)
  })

  it('shrinks a medium word ("negotiate") until it fits whole, instead of cutting it', () => {
    measureLikeABrowser()
    renderWithIntl(
      <StudyCard size="hero">
        <StudyCardWord lang="en">negotiate</StudyCardWord>
      </StudyCard>,
    )
    const word = screen.getByText('negotiate')
    const size = Number.parseFloat(word.style.fontSize)
    expect(size).toBeGreaterThan(0)
    expect(9 * 0.6 * size).toBeLessThanOrEqual(412.5)
    expect(word.style.whiteSpace).toBe('nowrap')
  })
})
