import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import type { SearchRow } from '../screens/search-model'

import { SearchView, type SearchViewProps } from './search-view'

const row = (id: string, word: string, meaning: string, box: SearchRow['box'] = 0): SearchRow => ({ id, deckId: 'food', word, meaning, deckName: 'Món ăn Hàn Quốc', lang: 'ko', box })

const draw = (props: Partial<SearchViewProps> = {}) =>
  renderWithRouter(<SearchView query="김치" onQueryChange={vi.fn()} scope={null} onScopeChange={vi.fn()} results={{ status: 'ready', rows: [row('c1', '김치찌개', 'canh kim chi', 100), row('c2', '김치', 'kim chi', 100)], more: false }} {...props} />)

describe('SearchView (S22, SCR-C-SEARCH)', () => {
  it('gives tips in a bento card inside the obsidian stage shell before a query (ST-C-SEARCH-INITIAL)', async () => {
    const { container } = await draw({ query: '', results: { status: 'idle' } })
    assertScreenContracts(container)
    expect(container.firstElementChild).toHaveClass('bg-surface-tint')
    const band = container.querySelector('[data-part="band"]')
    expect(band).not.toHaveClass('bg-stage')
    expect(within(band as HTMLElement).getByText('Tìm trong mọi bộ thẻ')).toHaveClass('md:hidden')
    expect(container.querySelector('[data-part="field"]')?.parentElement).toHaveClass('bg-surface-raised', 'shadow-popover-elevated')
    expect(container.querySelector('.bg-surface-raised [data-slot="empty"]')).not.toBeNull()
    expect(screen.getByText('Bạn muốn tìm gì?')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Xoá nội dung tìm' })).toBeNull()
  })

  it('keeps the title on the left edge of the narrow results column', async () => {
    const { container } = await draw({ query: '', results: { status: 'idle' } })
    const head = container.querySelector('[data-part="band"]')?.parentElement
    const body = container.querySelector('[data-slot="stage-page-body"]')
    expect(head).toHaveClass('max-w-240')
    expect(body).toHaveClass('max-w-240')
    expect(body).not.toHaveClass('max-w-312')
  })

  it('announces a running search with framed bento skeletons (ST-C-SEARCH-LOADING) and says when it fails (ST-C-SEARCH-ERROR)', async () => {
    const { container, unmount } = await draw({ results: { status: 'loading' } })
    const status = screen.getByRole('status')
    expect(status).toBeInTheDocument()
    expect(status).toHaveClass('sr-only', 'type-meta')
    expect(container.querySelectorAll('.bg-surface-raised [data-slot="skeleton"]').length).toBeGreaterThan(0)
    unmount()
    await draw({ results: { status: 'error' } })
    expect(screen.getByText('Chưa tìm được trên máy này.')).toBeInTheDocument()
    expect(screen.getByRole('alert').parentElement).toHaveClass('bg-surface-raised')
  })

  it('lists the matching cards in a bento list, the match marked, each opening the card (ST-C-SEARCH-LOADED, ACT-C-SEARCH-OPEN)', async () => {
    const { container } = await draw()
    assertScreenContracts(container)
    expect(screen.getByRole('heading', { name: '2 thẻ khớp' })).toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'Kết quả tìm kiếm' })
    expect(list).toHaveClass('rounded-3xl', 'md:rounded-4xl', 'bg-surface-raised', 'divide-y')
    expect(container.querySelector('[data-part="sec"]')?.parentElement).toHaveClass('gap-8', 'md:gap-10')
    expect(container.querySelector('[data-part="sec/rows"]')).toBe(list)
    const rows = within(list).getAllByRole('link')
    expect(rows[0]).toHaveAttribute('href', '/decks/food/cards/c1')
    expect(within(rows[0]!).getByText('김치', { selector: 'mark' })).toHaveClass('rounded-sm')
    expect(within(rows[0]!).getByText('canh kim chi, trong Món ăn Hàn Quốc')).toBeInTheDocument()
    expect(within(rows[1]!).getByRole('img', { name: 'Đã thuộc' })).toBeInTheDocument()
    expect(within(rows[1]!).getByText('Đã thuộc')).toBeVisible()
  })

  it('says when nothing matches in a bento card (ST-C-SEARCH-FILTERED-EMPTY) and when there are more than shown (ST-C-SEARCH-TOO-MANY)', async () => {
    const { container, unmount } = await draw({ query: 'xyz', results: { status: 'ready', rows: [], more: false } })
    expect(screen.getByText('Không có thẻ nào khớp')).toBeInTheDocument()
    expect(screen.getByText('Không thẻ nào chứa mọi từ trong "xyz".')).toBeInTheDocument()
    expect(container.querySelector('.bg-surface-raised [data-slot="empty"]')).not.toBeNull()
    unmount()
    await draw({ results: { status: 'ready', rows: [row('c1', '김치', 'kim chi')], more: true } })
    expect(screen.getByText('Hơn 1 thẻ khớp. Gõ thêm từ để thu hẹp.')).toBeInTheDocument()
  })

  it('types and clears the query (ACT-C-SEARCH-QUERY)', async () => {
    const onQueryChange = vi.fn()
    await draw({ query: '', results: { status: 'idle' }, onQueryChange })
    await userEvent.type(screen.getByRole('textbox', { name: 'Tìm trong mọi bộ thẻ' }), 'a')
    expect(onQueryChange).toHaveBeenLastCalledWith('a')
    onQueryChange.mockClear()
  })

  it('clears the query with the field button', async () => {
    const onQueryChange = vi.fn()
    await draw({ onQueryChange })
    await userEvent.click(screen.getByRole('button', { name: 'Xoá nội dung tìm' }))
    expect(onQueryChange).toHaveBeenCalledWith('')
  })

  it('separates matching decks from matching cards, highlights matches, and announces combined live status (ACT-C-SEARCH-OPEN-DECK)', async () => {
    await draw({
      query: 'canh',
      results: {
        status: 'ready',
        decks: [{ id: 'soups', name: 'Các món canh', pairLabel: 'KO → VI', cardCount: 12, illustrationKey: null }],
        moreDecks: false,
        rows: [row('c1', '김치찌개', 'canh kim chi', 100)],
        more: false,
      },
    })
    expect(screen.getByRole('status')).toHaveTextContent('1 bộ thẻ khớp, 1 thẻ khớp')
    expect(screen.getByRole('heading', { name: '1 bộ thẻ khớp' })).toBeInTheDocument()
    const deckList = screen.getByRole('list', { name: 'Bộ thẻ khớp' })
    expect(deckList).toHaveClass('rounded-3xl', 'md:rounded-4xl', 'bg-surface-raised', 'divide-y')
    const deckLinks = within(deckList).getAllByRole('link')
    expect(deckLinks[0]).toHaveAttribute('href', '/decks/soups')
    expect(within(deckLinks[0]!).getByText('canh', { selector: 'mark' })).toBeInTheDocument()
    const cardLinks = within(screen.getByRole('list', { name: 'Kết quả tìm kiếm' })).getAllByRole('link')
    expect(within(cardLinks[0]!).getByText('canh', { selector: 'mark' })).toBeInTheDocument()
  })

  it('announces deck-only results and shows truncation note when more decks match (ST-C-SEARCH-DECKS-ONLY)', async () => {
    await draw({
      query: 'korean',
      results: {
        status: 'ready',
        decks: [{ id: 'k1', name: 'Korean TOPIK', pairLabel: 'KO → VI', cardCount: 0, illustrationKey: null }],
        moreDecks: true,
        rows: [],
        more: false,
      },
    })
    expect(screen.getByRole('status')).toHaveTextContent('1 bộ thẻ khớp')
    expect(screen.getByRole('heading', { name: '1 bộ thẻ khớp' })).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Kết quả tìm kiếm' })).toBeNull()
    expect(screen.getByText('Hơn 1 bộ thẻ khớp. Gõ thêm từ để thu hẹp.')).toBeInTheDocument()
  })

  it('offers the scope inside the raised command tray only when opened from a deck (ST-C-SEARCH-SCOPE-DECK, ST-C-SEARCH-SCOPE-GONE, ACT-C-SEARCH-SCOPE)', async () => {
    const { unmount } = await draw()
    expect(screen.queryByRole('group', { name: 'Phạm vi tìm kiếm' })).toBeNull()
    unmount()
    const onScopeChange = vi.fn()
    const { container } = await draw({ scope: { inDeck: true }, onScopeChange })
    const filterBar = container.querySelector('[data-filter-bar]')
    expect(filterBar).not.toBeNull()
    expect(filterBar?.parentElement).toHaveClass('bg-surface-raised', 'shadow-popover-elevated')
    expect(screen.getByRole('button', { name: 'Trong bộ này', pressed: true })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Tất cả app' }))
    expect(onScopeChange).toHaveBeenCalledWith(false)
  })
})
