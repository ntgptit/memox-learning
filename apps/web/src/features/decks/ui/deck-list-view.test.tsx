import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { DEFAULT_DECK_SORT } from '@/features/preferences'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { DeckNode } from '../domain/deck-list-model'
import type { LibraryPlan } from '../screens/library-plan'

import { DeckListView, type DeckListSelection, type DeckListViewProps } from './deck-list-view'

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

const reviewPlan: LibraryPlan = {
  dueCount: 14,
  newCount: 75,
  step: 'review',
  targets: [{ key: '1-2', label: 'KO → VI', firstLanguageId: 1, secondLanguageId: 2, count: 14 }],
  leadDeck: null,
}
const donePlan: LibraryPlan = { dueCount: 0, newCount: 0, step: null, targets: [], leadDeck: null }

function props(overrides: Partial<DeckListViewProps> = {}): DeckListViewProps {
  return {
    status: 'ready',
    onRetry: vi.fn(),
    decks: [deck()],
    rootCount: 1,
    pairChoices: [{ key: '1-2', label: 'KO → VI' }],
    pair: null,
    onPairChange: vi.fn(),
    sort: DEFAULT_DECK_SORT,
    onSortChange: vi.fn(),
    hiddenCount: 0,
    showHidden: false,
    onShowHiddenChange: vi.fn(),
    plan: reviewPlan,
    coverTerms: new Map([['d1', ['김치찌개', '국수']]]),
    stageCard: null,
    stateFilter: 'all',
    onStateFilterChange: vi.fn(),
    filterCounts: { all: 1, due: 1, new: 1, learned: 0 },
    ...overrides,
  }
}

function selectionProps(overrides: Partial<DeckListSelection> = {}): DeckListSelection {
  return {
    active: true,
    selected: new Set(['d1']),
    count: 1,
    allSelected: true,
    busy: false,
    onStart: vi.fn(),
    onToggle: vi.fn(),
    onDone: vi.fn(),
    onSelectAll: vi.fn(),
    onClear: vi.fn(),
    onHide: vi.fn(),
    onShow: vi.fn(),
    onRelearn: vi.fn(),
    onDelete: vi.fn(),
    ...overrides,
  }
}

describe('DeckListView (S15, SCR-C-DECK-LIST)', () => {
  const matchMedia = window.matchMedia
  beforeEach(() => {
    window.matchMedia = (query: string) => ({ ...matchMedia(query), matches: query === '(min-width: 48rem)' })
  })
  afterEach(() => {
    window.matchMedia = matchMedia
  })

  it('shows a skeleton while the decks are read (ST-C-DECK-LIST-LOADING)', async () => {
    await renderWithRouter(<DeckListView {...props({ status: 'loading', decks: [] })} />)
    const busy = await screen.findByRole('status', { name: 'Đang tải…' })
    expect(busy).toHaveAttribute('aria-busy', 'true')
    expect(busy).toHaveAttribute('data-part', 'band')
    expect(screen.queryByRole('list', { name: 'Danh sách bộ thẻ' })).not.toBeInTheDocument()
  })

  it('says in the dark block that the list could not be read, and reads it again (ST-C-DECK-LIST-ERROR)', async () => {
    const onRetry = vi.fn()
    const { container } = await renderWithRouter(<DeckListView {...props({ status: 'error', decks: [], onRetry })} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Không đọc được danh sách bộ thẻ')
    const retry = screen.getByRole('button', { name: 'Thử lại' })
    expect(container.querySelector('[data-part="band"]')).toContainElement(retry)
    fireEvent.click(retry)
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('offers to create a deck in the dark block and, flat under it, to import or to pick a curated deck (ST-C-DECK-LIST-EMPTY)', async () => {
    const { container } = await renderWithRouter(<DeckListView {...props({ decks: [], rootCount: 0, plan: donePlan })} />)
    expect(await screen.findByText('Chưa có bộ thẻ nào')).toBeInTheDocument()
    const band = container.querySelector('[data-part="band"]')!
    expect(band).toHaveTextContent('Chưa có bộ thẻ nào')
    expect(band.querySelector('[data-slot="cover-illustration"][data-key="16"]')).not.toBeNull()
    const create = screen.getByRole('link', { name: 'Tạo bộ thẻ' })
    expect(create).toHaveAttribute('href', '/decks/new')
    expect(create).toHaveAttribute('data-primary-action')
    expect(band).toContainElement(create)
    const others = screen.getByRole('list', { name: 'Cách khác để bắt đầu' })
    expect(band.contains(others)).toBe(false)
    expect(within(others).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/curated', '/decks/import'])
    expect(within(others).getByRole('link', { name: 'Bộ thẻ mẫu' })).toHaveAccessibleDescription(/quản trị viên biên soạn/)
    expect(container.querySelectorAll('[data-primary-action]')).toHaveLength(1)
  })

  it('lists each deck as a cover from 768 px: a link that says what waits, with its learned percent (ST-C-DECK-LIST-LOADED, ACT-C-DECK-LIST-OPEN)', async () => {
    await renderWithRouter(<DeckListView {...props()} />)
    const list = await screen.findByRole('list', { name: 'Danh sách bộ thẻ' })
    expect(list).toHaveClass('grid', 'md:grid-cols-3', 'lg:grid-cols-4')
    const link = within(list).getByRole('link', { name: 'Món ăn Hàn Quốc' })
    expect(link).toHaveAttribute('href', '/decks/d1')
    expect(link).toHaveAccessibleDescription('12 thẻ · Đã thuộc 33%')
    expect(within(link).getByText('6 cần ôn')).toBeInTheDocument()
    expect(within(list).getByRole('progressbar', { name: 'Đã thuộc 33%' })).toHaveAttribute('aria-valuenow', '33')
    expect(link.querySelector('[data-slot="progress-secondary"]')).not.toBeNull()
    expect(link.querySelector('[data-slot="deck-cover"][data-kind="deck"][data-size="tile"] [data-slot="cover-illustration"]')).not.toBeNull()
    expect(link.querySelector('[data-slot="deck-cover-thumb"]')).toBeNull()
    expect([...link.classList].filter((name) => /^(?:border|bg-|shadow-)/.test(name))).toEqual([])
  })

  it('keeps the name and the count of a cover clear of its "⋯" menu, and the learned bar as wide as the cover', async () => {
    await renderWithRouter(<DeckListView {...props({ renderMenu: () => <button type="button">menu</button> })} />)
    const link = await screen.findByRole('link', { name: 'Món ăn Hàn Quốc' })
    expect(within(link).getByText('Món ăn Hàn Quốc')).toHaveClass('truncate', 'mr-10')
    expect(within(link).getByText('12 thẻ')).toHaveClass('truncate', 'mr-10')
    expect(link.querySelector('[data-slot="deck-cover-caption"]')).not.toHaveClass('mr-10')
    expect(screen.getByRole('button', { name: 'menu' }).parentElement).toHaveClass('absolute', 'right-0')
  })

  it('draws a deck of sub-decks as a folder cover', async () => {
    const parent = deck({ id: 'p', name: 'TOPIK II', hasOwnCards: false, isFolder: true, children: [deck({ id: 'c1' })] })
    await renderWithRouter(<DeckListView {...props({ decks: [parent] })} />)
    expect((await screen.findByRole('link', { name: 'TOPIK II' })).querySelector('[data-slot="deck-cover"]')).toHaveAttribute('data-kind', 'folder')
  })

  it('puts each deck\'s "⋯" menu beside its link, not inside it (ACT-C-DECK-LIST-ROW-MENU)', async () => {
    const renderMenu = vi.fn((node: DeckNode) => <button type="button">{`Thao tác cho ${node.name}`}</button>)
    await renderWithRouter(<DeckListView {...props({ renderMenu })} />)
    const list = await screen.findByRole('list', { name: 'Danh sách bộ thẻ' })
    const menu = within(list).getByRole('button', { name: 'Thao tác cho Món ăn Hàn Quốc' })
    expect(within(list).getByRole('link', { name: 'Món ăn Hàn Quốc' })).not.toContainElement(menu)
    expect(renderMenu).toHaveBeenCalledWith(expect.objectContaining({ id: 'd1' }))
  })

  it('names a deck of sub-decks by its sub-decks and new cards, and marks a hidden deck (ST-C-DECK-LIST-HIDDEN-DECK)', async () => {
    const parent = deck({ id: 'p', name: 'TOPIK II', hasOwnCards: false, dueCount: 0, newCount: 60, children: [deck({ id: 'c1' }), deck({ id: 'c2' })], hidden: true })
    await renderWithRouter(<DeckListView {...props({ decks: [parent], hiddenCount: 1, showHidden: true })} />)
    const link = await screen.findByRole('link', { name: 'TOPIK II' })
    expect(link).toHaveAccessibleDescription('2 bộ con · Đã thuộc 33% · 60 thẻ mới')
    expect(within(link).getByText(/Đã ẩn/)).toBeInTheDocument()
  })

  it('reviews the library from one primary link when one pair has cards due (ACT-C-DECK-LIST-STUDY)', async () => {
    await renderWithRouter(<DeckListView {...props()} />)
    const stage = await screen.findByRole('region', { name: '14 thẻ đến hạn' })
    expect(within(stage).getByText('Cả thư viện')).toBeInTheDocument()
    expect(within(stage).getByRole('link', { name: 'Ôn tập 14 thẻ' })).toHaveAttribute('href', '/decks/review?first=1&second=2')
    expect(document.querySelectorAll('[data-primary-action]')).toHaveLength(1)
  })

  it('asks which pair to review when several pairs have cards due (ACT-C-DECK-LIST-TODAY-STEP)', async () => {
    const plan: LibraryPlan = {
      ...reviewPlan,
      targets: [
        { key: '3-2', label: 'EN → VI', firstLanguageId: 3, secondLanguageId: 2, count: 8 },
        { key: '1-2', label: 'KO → VI', firstLanguageId: 1, secondLanguageId: 2, count: 6 },
      ],
    }
    await renderWithRouter(<DeckListView {...props({ plan })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Ôn tập 14 thẻ' }))
    expect(await screen.findByRole('menuitem', { name: 'EN → VI · 8' })).toHaveAttribute('href', '/decks/review?first=3&second=2')
  })

  it('has no study button when nothing waits (ST-C-DECK-LIST-NOTHING-TODAY)', async () => {
    await renderWithRouter(<DeckListView {...props({ plan: donePlan })} />)
    expect(await screen.findByRole('heading', { name: 'Hôm nay xong rồi' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Ôn tập|Học/ })).not.toBeInTheDocument()
  })

  it('filters by language pair from two pairs (ACT-C-DECK-LIST-FILTER-PAIR, ST-C-DECK-LIST-PAIR-FILTER)', async () => {
    const onPairChange = vi.fn()
    const pairChoices = [
      { key: '1-2', label: 'KO → VI' },
      { key: '3-2', label: 'EN → VI' },
    ]
    await renderWithRouter(<DeckListView {...props({ pairChoices, onPairChange })} />)
    const group = await screen.findByRole('group', { name: 'Cặp ngôn ngữ' })
    expect(within(group).getByRole('button', { name: 'Mọi cặp' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(within(group).getByRole('button', { name: 'EN → VI' }))
    expect(onPairChange).toHaveBeenCalledWith('3-2')
  })

  it('filters by study state from chips that count the decks (ACT-C-DECK-LIST-FILTER-STATE)', async () => {
    const onStateFilterChange = vi.fn()
    await renderWithRouter(<DeckListView {...props({ onStateFilterChange, filterCounts: { all: 6, due: 4, new: 3, learned: 1 } })} />)
    const chips = await screen.findByRole('group', { name: 'Lọc bộ thẻ' })
    expect(within(chips).getByRole('button', { name: 'Tất cả' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(within(chips).getByRole('button', { name: 'Cần ôn 4' }))
    expect(onStateFilterChange).toHaveBeenCalledWith('due')
    expect(within(chips).getByRole('button', { name: 'Mới 3' })).toBeInTheDocument()
    expect(within(chips).getByRole('button', { name: 'Đã thuộc 1' })).toBeInTheDocument()
  })

  it('hides the pair filter with one pair, and says when the chosen pair has no deck (ST-C-DECK-LIST-FILTERED-EMPTY)', async () => {
    await renderWithRouter(<DeckListView {...props({ decks: [] })} />)
    expect(await screen.findByText('Không có bộ thẻ nào khớp bộ lọc này.')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Cặp ngôn ngữ' })).not.toBeInTheDocument()
  })

  it('changes the order from the order menu (ACT-C-DECK-LIST-SORT)', async () => {
    const onSortChange = vi.fn()
    await renderWithRouter(<DeckListView {...props({ onSortChange })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Tên A → Z' }))
    await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Mới sửa trước' }))
    expect(onSortChange).toHaveBeenCalledWith({ key: 'updated', direction: 'desc' })
  })

  it('shows hidden decks from the order menu, only when some are hidden (ST-C-DECK-LIST-HIDDEN-DECK)', async () => {
    const onShowHiddenChange = vi.fn()
    await renderWithRouter(<DeckListView {...props({ onShowHiddenChange, hiddenCount: 2 })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Tên A → Z' }))
    await userEvent.click(await screen.findByRole('menuitemcheckbox', { name: 'Hiện cả bộ đã ẩn (2)' }))
    expect(onShowHiddenChange).toHaveBeenCalledWith(true, expect.anything())
  })

  it('starts selecting from the "Chọn bộ thẻ" button (ACT-C-DECK-LIST-SELECT)', async () => {
    const selection = selectionProps()
    await renderWithRouter(<DeckListView {...props({ selection: { ...selection, active: false } })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Chọn bộ thẻ' }))
    expect(selection.onStart).toHaveBeenCalledWith()
  })

  it('turns each tile into a checkbox and shows the selection bar while selecting (ST-C-DECK-LIST-SELECTING, ACT-C-DECK-LIST-SELECT-ALL, -BULK-HIDE, -BULK-DELETE)', async () => {
    const selection = selectionProps()
    await renderWithRouter(<DeckListView {...props({ selection, renderMenu: () => <button type="button">menu</button> })} />)
    const list = await screen.findByRole('list', { name: 'Danh sách bộ thẻ' })
    expect(within(list).queryByRole('link')).not.toBeInTheDocument()
    expect(within(list).queryByRole('button', { name: 'menu' })).not.toBeInTheDocument()
    const box = within(list).getByRole('checkbox', { name: 'Chọn Món ăn Hàn Quốc' })
    expect(box).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(box)
    expect(selection.onToggle).toHaveBeenCalledWith('d1')
    expect(selection.onToggle).toHaveBeenCalledTimes(1)
    await userEvent.click(within(list).getByText('Món ăn Hàn Quốc'))
    expect(selection.onToggle).toHaveBeenCalledTimes(2)
    const bar = screen.getByRole('toolbar', { name: 'Thao tác với bộ thẻ đã chọn' })
    expect(within(bar).getByText('Đã chọn 1 bộ thẻ')).toBeInTheDocument()
    await userEvent.click(within(bar).getByRole('button', { name: 'Ẩn' }))
    expect(selection.onHide).toHaveBeenCalled()
    await userEvent.click(within(bar).getByRole('button', { name: 'Xoá' }))
    expect(selection.onDelete).toHaveBeenCalled()
    await userEvent.click(within(bar).getByRole('button', { name: 'Bỏ chọn' }))
    expect(selection.onClear).toHaveBeenCalled()
  })

  it('learns again or shows the selected decks from the bar\'s menu, and leaves by Xong or Escape (ACT-C-DECK-LIST-BULK-RELEARN)', async () => {
    const selection = selectionProps({ allSelected: false })
    await renderWithRouter(<DeckListView {...props({ selection })} />)
    const bar = await screen.findByRole('toolbar', { name: 'Thao tác với bộ thẻ đã chọn' })
    await userEvent.click(within(bar).getByRole('button', { name: 'Chọn tất cả' }))
    expect(selection.onSelectAll).toHaveBeenCalled()
    await userEvent.click(within(bar).getByRole('button', { name: 'Thao tác' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Học lại' }))
    expect(selection.onRelearn).toHaveBeenCalled()
    await userEvent.click(within(bar).getByRole('button', { name: 'Thao tác' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Hiện lại' }))
    expect(selection.onShow).toHaveBeenCalled()
    await userEvent.click(within(bar).getByRole('button', { name: 'Xong' }))
    expect(selection.onDone).toHaveBeenCalledTimes(1)
    await userEvent.keyboard('{Escape}')
    expect(selection.onDone).toHaveBeenCalledTimes(2)
  })

  it('leads to import and create from the header, leaving card search to the top bar (ACT-C-DECK-LIST-IMPORT, -CREATE, -CURATED)', async () => {
    await renderWithRouter(<DeckListView {...props()} />)
    const tabs = await screen.findByRole('navigation', { name: 'Khu bộ thẻ' })
    expect(tabs.compareDocumentPosition(screen.getByRole('region', { name: '14 thẻ đến hạn' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(tabs).getByRole('link', { name: 'Của tôi' })).toHaveAttribute('aria-current', 'page')
    expect(within(tabs).getByRole('link', { name: 'Bộ thẻ mẫu' })).toHaveAttribute('href', '/curated')
    expect(screen.queryByRole('link', { name: 'Tìm thẻ' })).toBeNull()
    expect(screen.getAllByRole('link', { name: 'Nhập thẻ' })[0]).toHaveAttribute('href', '/decks/import')
    expect(screen.getAllByRole('link', { name: 'Tạo bộ' })[0]).toHaveAttribute('href', '/decks/new')
  })

  it('shows a deck with no cards once: no name on its cover, "Chưa có thẻ" under the name, no learned bar', async () => {
    await renderWithRouter(<DeckListView {...props({ decks: [deck({ id: 'd2', name: 'gfgfgd', cardCount: 0, newCount: 0, dueCount: 0, learnedPercent: 0, hasOwnCards: false })], coverTerms: new Map() })} />)
    const tile = await screen.findByRole('link', { name: 'gfgfgd' })
    expect(within(tile).getAllByText('gfgfgd')).toHaveLength(1)
    expect(within(tile).getByText('Chưa có thẻ')).toBeInTheDocument()
    expect(within(tile).queryByRole('progressbar')).toBeNull()
    expect(within(tile).queryByText(/Đã thuộc/)).toBeNull()
  })

  it('keeps the order and select buttons quiet, so only create and import carry a border', async () => {
    await renderWithRouter(<DeckListView {...props({ selection: selectionProps({ active: false }) })} />)
    const sort = await screen.findByRole('button', { name: 'Tên A → Z' })
    const select = screen.getByRole('button', { name: 'Chọn bộ thẻ' })
    for (const button of [sort, select]) {
      expect(button).toHaveClass('text-muted-foreground')
      expect(button).not.toHaveClass('border-input')
    }
  })

  it('stands flat on the page ground with one dark block: no band of words, no floating tray, no frame round the filters or the decks (owner 2026-12-23)', async () => {
    const { container } = await renderWithRouter(<DeckListView {...props({ rootCount: 4, stageCard: { word: '김치찌개', lang: 'ko', deck: 'Món ăn Hàn Quốc' } })} />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Bộ thẻ' })).toBeInTheDocument()
    expect(container.querySelector('[data-launch-state="ready"]')).toHaveClass('bg-background')
    expect(container.querySelector('[data-slot="stage-page-shell"]')).toBeNull()
    const stage = container.querySelector('[data-part="band"]') as HTMLElement
    expect(stage).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'rounded-4xl')
    expect(stage).not.toContainElement(screen.getByRole('navigation', { name: 'Khu bộ thẻ' }))
    expect(within(stage).getByText('김치찌개')).toBeInTheDocument()
    expect(container.querySelector('[data-part="panel"]')).toBeNull()
    expect(screen.queryByText('Ôn đúng lúc nhớ lâu, quản lý bộ thẻ và theo dõi tiến độ từng bộ.')).toBeNull()
    expect(screen.queryByText('4 bộ thẻ')).toBeNull()
    const filters = container.querySelector('[data-part="cl"]') as HTMLElement
    expect([...filters.classList].filter((name) => /^(?:border|bg-|shadow-|rounded)/.test(name))).toEqual([])
    assertScreenContracts(container)
  })

  it('keeps the dark block first on a phone when the library is empty, then the tabs', async () => {
    const { container } = await renderWithRouter(<DeckListView {...props({ decks: [], rootCount: 0, plan: donePlan })} />)
    expect(await screen.findByText('Chưa có bộ thẻ nào')).toBeInTheDocument()
    expect(container.querySelector('[data-part="cl"]')).toBeNull()
    expect(screen.getByRole('navigation', { name: 'Khu bộ thẻ' })).toBeInTheDocument()
    expect(container.querySelectorAll('[data-part="band"]')).toHaveLength(1)
  })

  it('keeps the dark block when the filters match no deck, since it counts the whole view', async () => {
    const { container } = await renderWithRouter(<DeckListView {...props({ decks: [], stateFilter: 'learned' })} />)
    expect(await screen.findByText('Không có bộ thẻ nào khớp bộ lọc này.')).toBeInTheDocument()
    expect(container.querySelector('[data-part="band"]')).not.toBeNull()
  })

  it('turns a cover into a checkbox with a ring while selecting', async () => {
    await renderWithRouter(<DeckListView {...props({ selection: selectionProps() })} />)
    const box = await screen.findByRole('checkbox', { name: 'Chọn Món ăn Hàn Quốc' })
    expect(box.closest('label')).toHaveClass('ring-2', 'ring-primary/40')
    expect(box.closest('label')!.querySelector('[data-slot="deck-cover"]')).not.toBeNull()
  })
})

describe('DeckListView below 768 px (owner 2026-12-23: rows on a phone, covers from 768 px)', () => {
  it('lists each deck as a flat row with a small cover, parted by lines', async () => {
    await renderWithRouter(<DeckListView {...props({ decks: [deck(), deck({ id: 'd2', name: 'Du lịch Seoul', dueCount: 0 })] })} />)
    const list = await screen.findByRole('list', { name: 'Danh sách bộ thẻ' })
    expect(list).toHaveClass('divide-y', 'divide-border')
    expect([...list.classList].filter((name) => /grid-cols/.test(name))).toEqual([])
    const link = within(list).getByRole('link', { name: 'Món ăn Hàn Quốc' })
    expect(link).toHaveAccessibleDescription('12 thẻ · Đã thuộc 33%')
    expect(link.querySelector('[data-slot="deck-cover-thumb"]')).not.toBeNull()
    expect(link.querySelector('[data-slot="deck-cover"]')).toBeNull()
    expect([...link.classList].filter((name) => /^(?:border|bg-|shadow-)/.test(name))).toEqual([])
    expect(within(link).getByRole('progressbar', { name: 'Đã thuộc 33%' })).toBeInTheDocument()
  })

  it('ends the words of a row before the tap area of its "⋯" menu', async () => {
    await renderWithRouter(<DeckListView {...props({ renderMenu: () => <button type="button">menu</button> })} />)
    const link = await screen.findByRole('link', { name: 'Món ăn Hàn Quốc' })
    expect(link.querySelector('[data-slot="deck-tile-body"]')).toHaveClass('pr-10')
    expect(screen.getByRole('button', { name: 'menu' }).parentElement).toHaveClass('absolute', 'right-0')
  })

  it('sets the due count of a deck apart in an accent badge, so decks to review stand out', async () => {
    await renderWithRouter(<DeckListView {...props()} />)
    const due = await screen.findByText('6 cần ôn')
    expect(due).toHaveClass('bg-accent', 'text-accent-foreground')
  })

  it('puts the dark block first, as on the other hubs, and the tabs, the filter button and the add menu in one row under it (owner 2026-12-23)', async () => {
    const { container } = await renderWithRouter(<DeckListView {...props({ selection: selectionProps({ active: false }) })} />)
    const stage = await screen.findByRole('region', { name: '14 thẻ đến hạn' })
    const tabs = screen.getByRole('navigation', { name: 'Khu bộ thẻ' })
    expect(stage.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const bar = container.querySelector('[data-part="ph"]') as HTMLElement
    expect(bar).toContainElement(tabs)
    expect(within(bar).getByRole('button', { name: 'Lọc bộ thẻ' })).toBeInTheDocument()
    expect(within(bar).getByRole('button', { name: 'Thêm bộ thẻ' })).toBeInTheDocument()
    expect([...bar.classList].filter((name) => /^(?:border|bg-|shadow-|rounded)/.test(name))).toEqual([])
    expect(container.querySelector('[data-part="cl"]')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Chọn bộ thẻ' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Nhập thẻ' })).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Bộ thẻ' })).toHaveClass('sr-only')
  })

  it('creates or imports a deck from the add menu (ACT-C-DECK-LIST-CREATE, -IMPORT)', async () => {
    await renderWithRouter(<DeckListView {...props()} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm bộ thẻ' }))
    expect(await screen.findByRole('menuitem', { name: 'Tạo bộ thẻ' })).toHaveAttribute('href', '/decks/new')
    expect(screen.getByRole('menuitem', { name: 'Nhập thẻ' })).toHaveAttribute('href', '/decks/import')
  })

  it('starts selecting from the filter sheet, which then closes (ACT-C-DECK-LIST-SELECT)', async () => {
    const selection = selectionProps({ active: false })
    await renderWithRouter(<DeckListView {...props({ selection })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Lọc bộ thẻ' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Chọn bộ thẻ' }))
    expect(selection.onStart).toHaveBeenCalledWith()
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('says how many filters are on beside the filter icon', async () => {
    await renderWithRouter(<DeckListView {...props({ stateFilter: 'due', showHidden: true, hiddenCount: 1 })} />)
    expect(within(await screen.findByRole('button', { name: 'Lọc bộ thẻ, 2 đang bật' })).getByText('2')).toBeInTheDocument()
  })

  it('keeps the filter button the size of an icon when filters are on, so the row stays on one line', async () => {
    await renderWithRouter(<DeckListView {...props({ stateFilter: 'due', showHidden: true, hiddenCount: 1 })} />)
    expect(await screen.findByRole('button', { name: 'Lọc bộ thẻ, 2 đang bật' })).toHaveAttribute('data-size', 'icon')
  })

  it('keeps the tabs and the add menu when the library is empty or still loading, with no filter button', async () => {
    const empty = await renderWithRouter(<DeckListView {...props({ decks: [], rootCount: 0, plan: donePlan })} />)
    expect(await screen.findByRole('navigation', { name: 'Khu bộ thẻ' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Thêm bộ thẻ' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Lọc bộ thẻ' })).toBeNull()
    const band = empty.container.querySelector('[data-part="band"]')!
    expect(band.compareDocumentPosition(screen.getByRole('navigation', { name: 'Khu bộ thẻ' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    empty.unmount()
    await renderWithRouter(<DeckListView {...props({ status: 'loading', decks: [] })} />)
    const busy = await screen.findByRole('status', { name: 'Đang tải…' })
    expect(busy.compareDocumentPosition(screen.getByRole('navigation', { name: 'Khu bộ thẻ' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('turns a row into a checkbox with a ring while selecting, still without a frame', async () => {
    await renderWithRouter(<DeckListView {...props({ selection: selectionProps() })} />)
    const label = (await screen.findByRole('checkbox', { name: 'Chọn Món ăn Hàn Quốc' })).closest('label')!
    expect(label).toHaveClass('ring-2', 'ring-primary/40')
    expect(label).not.toHaveClass('bg-surface-raised', 'shadow-card-rest')
  })
})
