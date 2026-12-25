import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { DeckNode } from '../domain/deck-list-model'

import { DeckActionsMenu, type DeckActionsMenuProps } from './deck-actions-menu'
import { DeckCardList, type CardListSelection, type DeckCardListProps } from './deck-card-list'
import { DeckDetailEmpty, DeckDetailHeader, DeckDetailStatus, DeckPageFrame, DeckSubDecks } from './deck-detail-view'
import { DeckMenuDialogs, type DeckMenuDialogsProps } from './deck-menu-dialogs'

function deck(overrides: Partial<DeckNode> = {}): DeckNode {
  return {
    id: 'd1',
    name: 'Món ăn Hàn Quốc',
    pairLabel: 'KO → VI',
    termLang: 'ko',
    illustrationKey: null,
    pairKey: '1-2',
    hidden: false,
    cardCount: 12,
    newCount: 2,
    dueCount: 6,
    stages: { learned: 4, late: 2, early: 4, fresh: 2 },
    learnedPercent: 33,
    inProgressPercent: 83,
    learningCount: 10,
    playableCount: 12,
    hasOpenSession: false,
    action: 'review',
    learned: false,
    hasOwnCards: true,
    author: null,
    note: null,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    children: [],
    ...overrides,
  }
}

const header = (node: DeckNode) => <DeckDetailHeader deck={node} meta="Korean → Vietnamese · 12 thẻ" terms={['김치찌개']} menu={null} />

describe('DeckDetailHeader (S16, SCR-C-DECK-DETAIL)', () => {
  it('shows the name, three numbers, the learned line and one primary review link (ST-C-DECK-DETAIL-STUDY-REVIEW, ACT-C-DECK-DETAIL-STUDY)', async () => {
    await renderWithRouter(header(deck()))
    expect(await screen.findByRole('heading', { level: 1, name: 'Món ăn Hàn Quốc' })).toBeInTheDocument()
    expect(screen.getByText('cần ôn').previousSibling).toHaveTextContent('6')
    expect(screen.getByRole('progressbar', { name: 'Tiến độ Món ăn Hàn Quốc' })).toHaveAttribute('aria-valuenow', '33')
    expect(screen.getByText('Đã thuộc 33%, 4 trên 12 thẻ')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ôn tập 6 thẻ' })).toHaveAttribute('href', '/decks/d1/review')
    expect(screen.getByRole('link', { name: 'Thêm thẻ' })).toHaveAttribute('href', '/decks/d1/cards/new')
  })

  it('learns new cards, or resumes, when nothing is due (ST-C-DECK-DETAIL-STUDY-LEARN, -RESUME)', async () => {
    await renderWithRouter(header(deck({ action: 'learn', dueCount: 0 })))
    expect(await screen.findByRole('link', { name: 'Học 2 thẻ mới' })).toHaveAttribute('href', '/decks/d1/learn')
  })

  it('resumes without a second question when the page has no resume dialog (SCR-C-SESSION-RESUME)', async () => {
    await renderWithRouter(header(deck({ action: 'resume', dueCount: 0 })))
    expect(await screen.findByRole('link', { name: 'Tiếp tục học' })).toHaveAttribute('href', '/decks/d1/learn?session=continue')
  })

  it('asks whether to resume or start over when the deck has a saved session (ST-C-DECK-DETAIL-STUDY-RESUME)', async () => {
    const onResume = vi.fn()
    await renderWithRouter(<DeckDetailHeader deck={deck({ action: 'resume', dueCount: 0 })} meta="" terms={[]} menu={null} onResume={onResume} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Tiếp tục học' }))
    expect(onResume).toHaveBeenCalled()
  })

  it('has no study button and says so when every card is learned (ST-C-DECK-DETAIL-NOTHING-DUE)', async () => {
    await renderWithRouter(header(deck({ action: null, dueCount: 0, newCount: 0, learned: true })))
    expect(await screen.findByText('Mọi thẻ của bộ đã thuộc. Ôn sớm hoặc Kiểm tra ở menu ⋯.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Ôn tập|Học/ })).not.toBeInTheDocument()
  })

  it('offers a sub-deck instead of a card for a deck of decks (ST-C-DECK-DETAIL-SUBDECKS)', async () => {
    await renderWithRouter(header(deck({ hasOwnCards: false, children: [deck({ id: 'c1' })] })))
    expect(await screen.findByRole('link', { name: 'Tạo bộ con' })).toHaveAttribute('href', '/decks/new?parent=d1')
    expect(screen.queryByRole('link', { name: 'Thêm thẻ' })).not.toBeInTheDocument()
  })

  it('shows the default clay CoverIllustration of the deck on its cover, taken from its id (ADR 0008)', async () => {
    const { container } = await renderWithRouter(header(deck()))
    const art = container.querySelector('[data-slot="deck-cover"] [data-slot="cover-illustration"]')
    expect(art).not.toBeNull()
    const again = await renderWithRouter(header(deck()))
    expect(again.container.querySelector('[data-slot="cover-illustration"]')).toHaveAttribute('data-key', art?.getAttribute('data-key'))
  })

  it('draws the pencil of an empty deck flat on the page with the way to a sub-deck (ST-C-DECK-DETAIL-EMPTY)', async () => {
    const { container } = await renderWithRouter(<DeckDetailEmpty deckId="d1" />)
    expect(await screen.findByRole('link', { name: 'Tạo bộ con' })).toHaveAttribute('href', '/decks/new?parent=d1')
    expect(container.querySelector('[data-slot="cover-illustration"][data-key="14"]')).not.toBeNull()
    expect(container.querySelector('[data-slot="empty"]')).not.toBeNull()
    expect(container.querySelector('.bg-surface-raised')).toBeNull()
  })

  it('writes every number with the locale grouping and greys the figures that are zero', async () => {
    const big = deck({ action: 'learn', dueCount: 0, newCount: 3289, cardCount: 3289, stages: { learned: 0, late: 0, early: 0, fresh: 3289 }, learnedPercent: 0 })
    await renderWithRouter(header(big))
    const figure = (label: string) => screen.getByText(label).previousElementSibling!
    expect(figure('thẻ mới')).toHaveTextContent('3.289')
    expect(figure('thẻ mới')).toHaveClass('text-foreground')
    expect(figure('cần ôn')).toHaveTextContent('0')
    expect(figure('cần ôn')).toHaveClass('text-muted-foreground')
    expect(figure('đã thuộc')).toHaveClass('text-muted-foreground')
    expect(screen.getByText('Đã thuộc 0%, 0 trên 3.289 thẻ')).toBeInTheDocument()
  })

  it('says a hidden deck is hidden (ST-C-DECK-DETAIL-HIDDEN)', async () => {
    await renderWithRouter(header(deck({ hidden: true })))
    expect(await screen.findByText('Bộ này đang ẩn: không được học và không cộng vào bộ cha.')).toBeInTheDocument()
  })

  it('holds the title, stats, progress, primary action and cover in one rounded dark stage block with no floating tray', async () => {
    const { container } = await renderWithRouter(<DeckDetailHeader deck={deck()} meta="Korean → Vietnamese · 12 thẻ" backPath="/decks/parent-1" menu={null} />)
    const band = container.querySelector('[data-part="band"]') as HTMLElement
    expect(band).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'rounded-4xl')
    expect(screen.getByRole('link', { name: 'Bộ thẻ' })).toHaveAttribute('href', '/decks/parent-1')
    expect(within(band).getByRole('link', { name: 'Ôn tập 6 thẻ' })).toHaveAttribute('data-primary-action', '')
    expect(within(band).getByRole('progressbar', { name: 'Tiến độ Món ăn Hàn Quốc' })).toBeInTheDocument()
    expect(container.querySelector('[data-part="dhead/cvw"]')).not.toBeNull()
    expect(container.querySelector('[data-part="dhead/h1"]')).toHaveClass('text-balance')
    expect(container.querySelector('[data-part="dhead/h1"]')?.textContent).toBe('Món ăn Hàn\u00a0Quốc')
    expect(container.querySelector('[data-part="dhead/cl"]')).toHaveClass('items-end', 'md:items-center')
    expect(container.querySelector('.bg-surface-raised')).toBeNull()
    assertScreenContracts(container)
  })
})

describe('DeckSubDecks (ST-C-DECK-DETAIL-SUBDECKS)', () => {
  const children = [deck({ id: 'c1', name: 'Common' }), deck({ id: 'c2', name: 'Vitamin' })]

  it('gives each sub-deck the ⋯ menu of the deck list and shows flat rows on phone and covers on desktop (ACT-C-DECK-DETAIL-SUB-MENU, -SUB-FILTER, -SUB-SORT)', async () => {
    const realMatchMedia = window.matchMedia
    try {
      window.matchMedia = (query: string) => ({ ...realMatchMedia(query), matches: false })
      const phone = await renderWithRouter(
        <DeckSubDecks decks={children} total={2} coverTerms={new Map()} renderMenu={(child) => <button type="button">{`Menu ${child.name}`}</button>} controls={<div>Bộ lọc bộ con</div>} />,
      )
      expect(await screen.findByRole('heading', { level: 2, name: '2 bộ con' })).toBeInTheDocument()
      expect(screen.getByRole('list')).toHaveClass('divide-y', 'border-y')
      expect(screen.getByRole('button', { name: 'Menu Common' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Menu Vitamin' })).toBeInTheDocument()
      const head = screen.getByRole('heading', { level: 2 }).parentElement
      expect(head).toHaveAttribute('data-part', 'sec/head')
      expect(head).toContainElement(screen.getByText('Bộ lọc bộ con'))
      assertScreenContracts(phone.container)
      phone.unmount()

      window.matchMedia = (query: string) => ({ ...realMatchMedia(query), matches: query === '(min-width: 48rem)' })
      const desktop = await renderWithRouter(
        <DeckSubDecks decks={children} total={2} coverTerms={new Map()} renderMenu={(child) => <button type="button">{`Menu ${child.name}`}</button>} />,
      )
      const grid = await screen.findByRole('list')
      expect(grid).toHaveClass('grid', 'lg:grid-cols-4')
      expect(grid.querySelectorAll('[data-slot="deck-cover"]')).toHaveLength(2)
      assertScreenContracts(desktop.container)
    } finally {
      window.matchMedia = realMatchMedia
    }
  })

  it('says so when the filter leaves no sub-deck, keeping the count of all of them in the heading (ST-C-DECK-DETAIL-SUBDECKS-FILTERED-EMPTY)', async () => {
    const { container } = await renderWithRouter(<DeckSubDecks decks={[]} total={2} coverTerms={new Map()} />)
    expect(await screen.findByRole('heading', { level: 2, name: '2 bộ con' })).toBeInTheDocument()
    expect(screen.getByText('Không có bộ thẻ nào khớp bộ lọc này.')).toBeInTheDocument()
    expect(container.querySelector('[data-slot="empty"]')).not.toBeNull()
    expect(container.querySelector('[data-slot="section-surface"]')).toBeNull()
    assertScreenContracts(container)
  })
})

describe('DeckDetailStatus', () => {
  it('says the deck is gone on a clean flat surface, with a way back (ST-C-DECK-DETAIL-NOT-FOUND)', async () => {
    const { container } = await renderWithRouter(<DeckDetailStatus status="missing" />)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Không tìm thấy bộ thẻ')
    expect(container.querySelector('.bg-surface-raised')).toBeNull()
    expect(screen.getAllByRole('link', { name: 'Bộ thẻ' }).at(-1)).toHaveAttribute('href', '/decks')
    assertScreenContracts(container)
  })

  it('shows a dark stage loading skeleton and a clean flat error (ST-C-DECK-DETAIL-LOADING, -ERROR)', async () => {
    const { container, unmount } = await renderWithRouter(<DeckDetailStatus status="loading" />)
    const status = await screen.findByRole('status', { name: 'Đang tải…' })
    expect(status).toHaveAttribute('aria-busy', 'true')
    expect(status).toHaveClass('sr-only', 'type-meta')
    expect(container.querySelector('[data-part="band"]')).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'rounded-4xl')
    expect(container.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0)
    assertScreenContracts(container)
    unmount()
    const errorRender = await renderWithRouter(<DeckDetailStatus status="error" />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Không đọc được bộ thẻ')
    assertScreenContracts(errorRender.container)
  })
})

function menuProps(overrides: Partial<DeckActionsMenuProps> = {}): DeckActionsMenuProps {
  return {
    deckId: 'd1',
    deckName: 'Món ăn Hàn Quốc',
    newCount: 2,
    learningCount: 4,
    playableCount: 12,
    primaryLearns: false,
    hasOwnCards: true,
    hidden: false,
    onCopy: vi.fn(),
    onExportCsv: vi.fn(),
    onExportExcel: vi.fn(),
    onToggleHidden: vi.fn(),
    onRelearn: vi.fn(),
    onReset: vi.fn(),
    onDelete: vi.fn(),
    ...overrides,
  }
}

describe('DeckActionsMenu (SCR-C-DECK-MENU) from md: a dropdown', () => {
  const matchMedia = window.matchMedia
  beforeEach(() => {
    window.matchMedia = (query: string) => ({ ...matchMedia(query), matches: query === '(min-width: 48rem)' })
  })
  afterEach(() => {
    window.matchMedia = matchMedia
  })

  it('links the other study modes and the deck’s pages (ST-C-DECK-MENU-OPEN, ACT-C-DECK-MENU-EARLY, -CHECK, -SINGLE, -AUTOPLAY, -EDIT)', async () => {
    await renderWithRouter(<DeckActionsMenu {...menuProps()} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Thao tác cho Món ăn Hàn Quốc' }))
    const menu = await screen.findByRole('menu')
    expect(within(menu).getByRole('menuitem', { name: /Học mới/ })).toHaveAttribute('href', '/decks/d1/learn')
    expect(within(menu).getByRole('menuitem', { name: /Ôn sớm/ })).toHaveAttribute('href', '/decks/d1/review?mode=repeat_intermediate')
    expect(within(menu).getByRole('menuitem', { name: 'Kiểm tra' })).toHaveAttribute('href', '/decks/d1/review?mode=check')
    expect(within(menu).getByRole('menuitem', { name: 'Một game' })).toHaveAttribute('href', '/decks/d1/review?mode=single_game')
    expect(within(menu).getByRole('menuitem', { name: 'Tự phát' })).toHaveAttribute('href', '/decks/d1/auto-play')
    expect(within(menu).getByRole('menuitem', { name: 'Sửa thông tin' })).toHaveAttribute('href', '/decks/d1/edit')
    expect(within(menu).getByRole('menuitem', { name: /Tạo bộ con/ })).toHaveAttribute('aria-disabled', 'true')
  })

  it('turns off a mode the deck has no card for, and does not repeat the primary learn (ST-C-DECK-MENU-MODE-DISABLED)', async () => {
    await renderWithRouter(<DeckActionsMenu {...menuProps({ learningCount: 0, primaryLearns: true })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Thao tác cho Món ăn Hàn Quốc' }))
    const menu = await screen.findByRole('menu')
    expect(within(menu).getByRole('menuitem', { name: /Ôn sớm/ })).toHaveAttribute('aria-disabled', 'true')
    expect(within(menu).queryByRole('menuitem', { name: /Học mới/ })).not.toBeInTheDocument()
  })

  it('starts with the deck\'s own step when the menu sits on a tile that has no study button (ACT-C-DECK-LIST-DETAIL-STUDY)', async () => {
    await renderWithRouter(<DeckActionsMenu {...menuProps({ placement: 'tile', step: { action: 'review', dueCount: 6, newCount: 2 } })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Thao tác cho Món ăn Hàn Quốc' }))
    const menu = await screen.findByRole('menu')
    const items = within(menu).getAllByRole('menuitem')
    expect(items[0]).toHaveAccessibleName('Ôn tập 6 thẻ')
    expect(items[0]).toHaveAttribute('href', '/decks/d1/review')
  })

  it('learns or resumes from the tile\'s step without repeating Học mới (ACT-C-DECK-LIST-DETAIL-STUDY)', async () => {
    const { unmount } = await renderWithRouter(<DeckActionsMenu {...menuProps({ placement: 'tile', step: { action: 'learn', dueCount: 0, newCount: 2 } })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Thao tác cho Món ăn Hàn Quốc' }))
    let menu = await screen.findByRole('menu')
    expect(within(menu).getAllByRole('menuitem')[0]).toHaveAccessibleName('Học 2 thẻ mới')
    expect(within(menu).queryByRole('menuitem', { name: /Học mới/ })).not.toBeInTheDocument()
    unmount()
    await renderWithRouter(<DeckActionsMenu {...menuProps({ placement: 'tile', step: { action: 'resume', dueCount: 0, newCount: 2 } })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Thao tác cho Món ăn Hàn Quốc' }))
    menu = await screen.findByRole('menu')
    expect(within(menu).getAllByRole('menuitem')[0]).toHaveAccessibleName('Tiếp tục học')
    expect(within(menu).getAllByRole('menuitem')[0]).toHaveAttribute('href', '/decks/d1/learn?session=continue')
  })

  it('asks the screen to delete (ACT-C-DECK-MENU-DELETE)', async () => {
    const onDelete = vi.fn()
    await renderWithRouter(<DeckActionsMenu {...menuProps({ onDelete })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Thao tác cho Món ăn Hàn Quốc' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xoá bộ thẻ' }))
    expect(onDelete).toHaveBeenCalled()
  })
})

function dialogProps(overrides: Partial<DeckMenuDialogsProps> = {}): DeckMenuDialogsProps {
  return {
    dialog: null,
    pending: false,
    deckName: 'Món ăn Hàn Quốc',
    copyTargets: [],
    onClose: vi.fn(),
    onConfirmDelete: vi.fn(),
    onConfirmReset: vi.fn(),
    onConfirmRelearn: vi.fn(),
    onConfirmCopy: vi.fn(),
    onConfirmExport: vi.fn(),
    ...overrides,
  }
}

describe('DeckMenuDialogs', () => {
  it('asks before deleting, naming what goes (ST-C-DECK-MENU-DELETE)', async () => {
    const onConfirmDelete = vi.fn()
    renderWithIntl(<DeckMenuDialogs {...dialogProps({ dialog: { kind: 'delete', deckCount: 3, cardCount: 40 }, onConfirmDelete })} />)
    const dialog = await screen.findByRole('alertdialog', { name: 'Xoá bộ thẻ?' })
    expect(dialog).toHaveTextContent('Xoá Món ăn Hàn Quốc, 2 bộ con và 40 thẻ')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xoá' }))
    expect(onConfirmDelete).toHaveBeenCalled()
  })

  it('asks before learning again and before resetting (SCR-C-DECK-RELEARN, ST-C-DECK-MENU-RESET)', async () => {
    const { rerender } = renderWithIntl(<DeckMenuDialogs {...dialogProps({ dialog: { kind: 'relearn', count: 7 } })} />)
    expect(await screen.findByRole('alertdialog', { name: 'Học lại bộ thẻ từ đầu?' })).toHaveTextContent('7 thẻ đã học')
    rerender(<DeckMenuDialogs {...dialogProps({ dialog: { kind: 'reset' } })} />)
    expect(await screen.findByRole('alertdialog', { name: 'Đặt lại thống kê?' })).toBeInTheDocument()
  })

  it('copies under the chosen deck or as a root (SCR-C-DECK-COPY, ACT-C-DECK-COPY-CONFIRM)', async () => {
    const onConfirmCopy = vi.fn()
    renderWithIntl(<DeckMenuDialogs {...dialogProps({ dialog: { kind: 'copy' }, onConfirmCopy })} />)
    const dialog = await screen.findByRole('dialog', { name: 'Sao chép bộ thẻ' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Sao chép' }))
    expect(onConfirmCopy).toHaveBeenCalledWith(null)
  })

  it('exports the chosen columns, the two words always on (SCR-C-DECK-EXPORT, ACT-C-DECK-EXPORT-COLUMNS)', async () => {
    const onConfirmExport = vi.fn()
    renderWithIntl(<DeckMenuDialogs {...dialogProps({ dialog: { kind: 'export' }, onConfirmExport })} />)
    const dialog = await screen.findByRole('dialog', { name: 'Xuất ra tệp CSV' })
    expect(within(dialog).getByRole('checkbox', { name: 'Mặt trước · Từ' })).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Hộp ôn tập' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xuất' }))
    expect(onConfirmExport).toHaveBeenCalledWith(expect.arrayContaining(['firstText', 'secondText', 'box']))
  })
})

function cardSelection(overrides: Partial<CardListSelection> = {}): CardListSelection {
  return {
    active: true,
    selected: new Set(['c1']),
    count: 1,
    allSelected: false,
    busy: false,
    onStart: vi.fn(),
    onToggle: vi.fn(),
    onDone: vi.fn(),
    onSelectAll: vi.fn(),
    onClear: vi.fn(),
    onMove: vi.fn(),
    onCopy: vi.fn(),
    onHide: vi.fn(),
    onShow: vi.fn(),
    onRelearn: vi.fn(),
    onDelete: vi.fn(),
    ...overrides,
  }
}

function listProps(overrides: Partial<DeckCardListProps> = {}): DeckCardListProps {
  return {
    deckId: 'd1',
    termLang: 'ko',
    totalCards: 2,
    cards: [
      { id: 'c1', word: '김치찌개', meaning: 'canh kim chi', status: { kind: 'due' }, box: 4 },
      { id: 'c2', word: '국수', meaning: 'mì sợi', status: { kind: 'box', box: 3 }, box: 3 },
    ],
    query: '',
    onQueryChange: vi.fn(),
    filter: null,
    onFilterChange: vi.fn(),
    sort: 'original',
    onSortChange: vi.fn(),
    narrowed: false,
    justAdded: null,
    endOfList: null,
    ...overrides,
  }
}

describe('DeckCardList (S16 cards)', () => {
  it('lists each card in a flat divider list as a link whose description is its status, led by CaptionedBoxMeter (ST-C-DECK-DETAIL-LOADED, ACT-C-DECK-DETAIL-OPEN-CARD)', async () => {
    const { container } = await renderWithRouter(<DeckCardList {...listProps()} />)
    expect(await screen.findByRole('heading', { name: '2 thẻ' })).toBeInTheDocument()
    const rows = container.querySelector('[data-part="sec/rows"]')
    expect(rows).toHaveClass('divide-y', 'border-y')
    expect(rows).not.toHaveClass('bg-surface-raised')
    const link = screen.getByRole('link', { name: /김치찌개/ })
    expect(link).toHaveAttribute('href', '/decks/d1/cards/c1')
    expect(link).toHaveAccessibleDescription('Đến hạn')
    expect(within(link).getByRole('img', { name: 'Hộp 4/7' })).toHaveAttribute('data-slot', 'box-meter')
    expect(within(link).getByText('4/7')).toBeVisible()
    expect(within(link).getByText('김치찌개')).toHaveAttribute('lang', 'ko')
    expect(within(link).getByText('김치찌개')).toHaveAttribute('data-free-name', '')
    expect(within(link).getByText('canh kim chi')).toHaveAttribute('data-free-name', '')
    expect(screen.getByRole('link', { name: /국수/ })).toHaveAccessibleDescription('Hộp 3')
  })

  it('searches the deck flat (ACT-C-DECK-DETAIL-SEARCH) and says when nothing matches without a card wrapper (ST-C-DECK-DETAIL-FILTERED-EMPTY)', async () => {
    const onQueryChange = vi.fn()
    const { container } = await renderWithRouter(<DeckCardList {...listProps({ onQueryChange, cards: [], narrowed: true })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Tìm' }))
    const box = screen.getByRole('searchbox', { name: 'Tìm trong bộ thẻ' })
    expect(box.closest('.bg-surface-raised')).toBeNull()
    await userEvent.type(box, 'k')
    expect(onQueryChange).toHaveBeenCalledWith('k')
    expect(screen.getByText('Không có thẻ nào khớp.')).toBeInTheDocument()
    expect(container.querySelector('[data-slot="empty"]')).not.toBeNull()
    expect(container.querySelector('[data-slot="section-surface"]')).toBeNull()
  })

  it('filters by stage including hidden cards and orders the cards (ACT-C-DECK-DETAIL-FILTER-STAGE, -SORT)', async () => {
    const onFilterChange = vi.fn()
    await renderWithRouter(<DeckCardList {...listProps({ onFilterChange })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Lọc và thứ tự thẻ' }))
    await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Cần ôn' }))
    expect(onFilterChange).toHaveBeenCalledWith('due')
    await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Đã ẩn' }))
    expect(onFilterChange).toHaveBeenCalledWith('excluded')
  })

  it('starts selecting from "Chọn thẻ" (ACT-C-DECK-DETAIL-BULK-*)', async () => {
    const selection = cardSelection({ active: false })
    await renderWithRouter(<DeckCardList {...listProps({ selection })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Chọn thẻ' }))
    expect(selection.onStart).toHaveBeenCalledWith()
  })

  it('turns each row into a checkbox and moves, copies, learns again or deletes from the bar (ST-C-DECK-DETAIL-SELECTING, ACT-C-DECK-DETAIL-BULK-MOVE, -COPY, -RELEARN, -DELETE)', async () => {
    const selection = cardSelection()
    await renderWithRouter(<DeckCardList {...listProps({ selection })} />)
    const list = await screen.findByRole('list', { name: 'Thẻ trong bộ' })
    expect(within(list).queryByRole('link')).not.toBeInTheDocument()
    expect(within(list).getByRole('checkbox', { name: /김치찌개/ })).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(within(list).getByText('국수'))
    expect(selection.onToggle).toHaveBeenCalledWith('c2')
    expect(selection.onToggle).toHaveBeenCalledTimes(1)
    const bar = screen.getByRole('toolbar', { name: 'Thao tác với thẻ đã chọn' })
    expect(within(bar).getByText('Đã chọn 1 thẻ')).toBeInTheDocument()
    await userEvent.click(within(bar).getByRole('button', { name: 'Chuyển' }))
    expect(selection.onMove).toHaveBeenCalled()
    await userEvent.click(within(bar).getByRole('button', { name: 'Sao chép' }))
    expect(selection.onCopy).toHaveBeenCalled()
    await userEvent.click(within(bar).getByRole('button', { name: 'Thao tác' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Ẩn khỏi học' }))
    expect(selection.onHide).toHaveBeenCalled()
    await userEvent.click(within(bar).getByRole('button', { name: 'Thao tác' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Hiện lại' }))
    expect(selection.onShow).toHaveBeenCalled()
    await userEvent.click(within(bar).getByRole('button', { name: 'Thao tác' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Học lại' }))
    expect(selection.onRelearn).toHaveBeenCalled()
    await userEvent.click(within(bar).getByRole('button', { name: 'Thao tác' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xoá' }))
    expect(selection.onDelete).toHaveBeenCalled()
  })

  it('shows transcription and note on a card row when present', async () => {
    await renderWithRouter(
      <DeckCardList
        {...listProps({
          cards: [{ id: 'c1', word: '김치찌개', transcription: 'gimchi-jjigae', meaning: 'canh kim chi', note: 'Món nóng mùa đông', status: { kind: 'due' }, box: 4 }],
        })}
      />,
    )
    expect(await screen.findByText('gimchi-jjigae')).toBeInTheDocument()
    expect(screen.getByText('Món nóng mùa đông')).toBeInTheDocument()
  })

  it('reads a word aloud when the device can (ACT-C-DECK-DETAIL-SPEAK)', async () => {
    const onSpeak = vi.fn()
    const { container } = await renderWithRouter(
      <DeckPageFrame>
        {header(deck())}
        <DeckCardList {...listProps({ onSpeak })} />
      </DeckPageFrame>,
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Đọc to: 김치찌개' }))
    expect(onSpeak).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1' }))
    assertScreenContracts(container)
  })

  it('toggles hiding a card on each row, dims hidden rows, and hides the button while selecting (ACT-C-DECK-DETAIL-EXCLUDE)', async () => {
    const onToggleExcluded = vi.fn()
    const cards = [
      { id: 'c1', word: '김치찌개', meaning: 'canh kim chi', status: { kind: 'due' as const }, box: 4 as const },
      { id: 'c2', word: '국수', meaning: 'mì sợi', status: { kind: 'excluded' as const }, box: 0 as const },
    ]
    const { container, unmount } = await renderWithRouter(<DeckCardList {...listProps({ cards, onToggleExcluded })} />)
    const hideBtn = await screen.findByRole('button', { name: 'Ẩn thẻ: 김치찌개' })
    expect(hideBtn).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(hideBtn)
    expect(onToggleExcluded).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1' }))

    const showBtn = screen.getByRole('button', { name: 'Hiện lại thẻ: 국수' })
    expect(showBtn).toHaveAttribute('aria-pressed', 'true')
    const hiddenLink = screen.getByRole('link', { name: /국수/ })
    expect(hiddenLink).toHaveAccessibleDescription('Đã ẩn')
    expect(hiddenLink).toHaveClass('opacity-60')
    expect(container.querySelector('#card-c2')).toHaveAttribute('data-excluded')
    await userEvent.click(showBtn)
    expect(onToggleExcluded).toHaveBeenCalledWith(expect.objectContaining({ id: 'c2' }))

    unmount()
    await renderWithRouter(<DeckCardList {...listProps({ cards, onToggleExcluded, selection: cardSelection() })} />)
    expect(await screen.findByRole('list', { name: 'Thẻ trong bộ' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ẩn thẻ: 김치찌개' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Hiện lại thẻ: 국수' })).not.toBeInTheDocument()
  })

  it('shows descriptive tooltips on hover for icon actions and box bars in the card list', async () => {
    const cards = [
      { id: 'c1', word: '김치찌개', meaning: 'canh kim chi', status: { kind: 'due' as const }, box: 4 as const },
      { id: 'c2', word: '국수', meaning: 'mì sợi', status: { kind: 'excluded' as const }, box: 0 as const },
    ]
    await renderWithRouter(<DeckCardList {...listProps({ cards, onToggleExcluded: vi.fn(), onSpeak: vi.fn() })} />)
    await userEvent.hover(await screen.findByRole('button', { name: 'Ẩn thẻ: 김치찌개' }))
    expect(await screen.findByText('Ẩn khỏi các chế độ học')).toBeInTheDocument()
    await userEvent.hover(screen.getByRole('button', { name: 'Hiện lại thẻ: 국수' }))
    expect(await screen.findByText('Hiện lại trong các chế độ học')).toBeInTheDocument()
    await userEvent.hover(screen.getByRole('button', { name: 'Đọc to: 김치찌개' }))
    expect(await screen.findByText('Đọc to')).toBeInTheDocument()
    await userEvent.hover(screen.getByRole('button', { name: 'Lọc và thứ tự thẻ' }))
    expect(await screen.findByText('Lọc và thứ tự thẻ')).toBeInTheDocument()
    await userEvent.hover(screen.getByRole('img', { name: 'Hộp 4/7' }))
    expect(await screen.findByText('Hộp 4/7')).toBeInTheDocument()
  })
})
