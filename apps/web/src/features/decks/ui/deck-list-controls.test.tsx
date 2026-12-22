import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { DEFAULT_DECK_SORT } from '@/features/preferences'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { DeckListControls, type DeckListControlsProps } from './deck-list-controls'

function props(overrides: Partial<DeckListControlsProps> = {}): DeckListControlsProps {
  return {
    pairChoices: [
      { key: '1-2', label: 'KO → VI' },
      { key: '3-2', label: 'EN → VI' },
    ],
    pair: null,
    onPairChange: vi.fn(),
    sort: DEFAULT_DECK_SORT,
    onSortChange: vi.fn(),
    hiddenCount: 2,
    showHidden: false,
    onShowHiddenChange: vi.fn(),
    stateFilter: 'all',
    onStateFilterChange: vi.fn(),
    filterCounts: { all: 6, due: 4, new: 3, learned: 1 },
    onStartSelect: vi.fn(),
    ...overrides,
  }
}

describe('DeckListControls below md: the filter sheet', () => {
  it('shows one filter button and "Chọn bộ thẻ" instead of the chips and the order menu', () => {
    const { container } = renderWithIntl(<DeckListControls {...props()} />)
    assertScreenContracts(container)
    expect(container.querySelector('[data-part="cl"]')).toHaveClass('bg-surface-raised', 'border-border')
    expect(screen.getByRole('button', { name: 'Lọc bộ thẻ' })).toBeInTheDocument()
    const select = screen.getByRole('button', { name: 'Chọn bộ thẻ' })
    expect(select).toHaveClass('text-muted-foreground')
    expect(select).not.toHaveClass('border-input')
    expect(screen.queryByRole('group', { name: 'Lọc bộ thẻ' })).not.toBeInTheDocument()
  })

  it('says how many filters are on in the button\'s name', () => {
    renderWithIntl(<DeckListControls {...props({ stateFilter: 'due', pair: '1-2', showHidden: true })} />)
    expect(screen.getByRole('button', { name: 'Lọc bộ thẻ, 3 đang bật' })).toBeInTheDocument()
  })

  it('chooses a study state, a pair, an order and the hidden decks in the sheet (ACT-C-DECK-FILTER-APPLY, ST-C-DECK-FILTER-MANY-PAIRS, -SHOW-HIDDEN)', async () => {
    const all = props()
    renderWithIntl(<DeckListControls {...all} />)
    await userEvent.click(screen.getByRole('button', { name: 'Lọc bộ thẻ' }))
    const sheet = await screen.findByRole('dialog', { name: 'Lọc bộ thẻ' })
    assertScreenContracts(sheet)
    await userEvent.click(within(within(sheet).getByRole('group', { name: 'Trạng thái học' })).getByRole('button', { name: 'Cần ôn 4' }))
    expect(all.onStateFilterChange).toHaveBeenCalledWith('due')
    await userEvent.click(within(within(sheet).getByRole('group', { name: 'Cặp ngôn ngữ' })).getByRole('button', { name: 'EN → VI' }))
    expect(all.onPairChange).toHaveBeenCalledWith('3-2')
    await userEvent.click(within(within(sheet).getByRole('group', { name: 'Sắp xếp' })).getByRole('button', { name: 'Mới sửa trước' }))
    expect(all.onSortChange).toHaveBeenCalledWith({ key: 'updated', direction: 'desc' })
    await userEvent.click(within(sheet).getByRole('checkbox', { name: 'Hiện cả bộ đã ẩn (2)' }))
    expect(all.onShowHiddenChange).toHaveBeenCalledWith(true)
  })

  it('has no pair section for one pair and no hidden switch when nothing is hidden (ST-C-DECK-FILTER-ONE-PAIR)', async () => {
    renderWithIntl(<DeckListControls {...props({ pairChoices: [{ key: '1-2', label: 'KO → VI' }], hiddenCount: 0 })} />)
    await userEvent.click(screen.getByRole('button', { name: 'Lọc bộ thẻ' }))
    const sheet = await screen.findByRole('dialog', { name: 'Lọc bộ thẻ' })
    assertScreenContracts(sheet)
    expect(within(sheet).queryByRole('group', { name: 'Cặp ngôn ngữ' })).not.toBeInTheDocument()
    expect(within(sheet).queryByRole('checkbox')).not.toBeInTheDocument()
  })
})
