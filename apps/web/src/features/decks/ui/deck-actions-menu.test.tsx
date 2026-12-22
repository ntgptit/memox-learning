import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { DeckActionsMenu, type DeckActionsMenuProps } from './deck-actions-menu'

function props(overrides: Partial<DeckActionsMenuProps> = {}): DeckActionsMenuProps {
  return {
    deckId: 'd1',
    deckName: 'Món ăn Hàn Quốc',
    pair: 'KO → VI',
    newCount: 2,
    learningCount: 0,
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

describe('DeckActionsMenu below md: a bottom sheet', () => {
  it('opens one layer headed by the deck\'s cover, name and pair, with a close button (ST-C-DECK-LIST-DETAIL-OPEN)', async () => {
    await renderWithRouter(<DeckActionsMenu {...props()} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Thao tác cho Món ăn Hàn Quốc' }))
    const sheet = await screen.findByRole('dialog', { name: 'Món ăn Hàn Quốc' })
    assertScreenContracts(sheet)
    expect(sheet).toHaveAccessibleDescription('KO → VI')
    expect(sheet.querySelector('[data-slot="cover-illustration"]')).not.toBeNull()
    expect(within(sheet).getByRole('button', { name: 'Đóng' })).toBeInTheDocument()
  })

  it('shows the study modes as tiles, the step first, a mode with nothing to ask turned off (ST-C-DECK-LIST-DETAIL-MODES)', async () => {
    await renderWithRouter(<DeckActionsMenu {...props({ placement: 'tile', step: { action: 'review', dueCount: 6, newCount: 2 } })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Thao tác cho Món ăn Hàn Quốc' }))
    const modes = within(await screen.findByRole('dialog')).getByRole('list', { name: 'Chế độ học' })
    const tiles = within(modes).getAllByRole('listitem')
    expect(within(tiles[0]!).getByRole('link', { name: 'Ôn tập 6 thẻ' })).toHaveAttribute('href', '/decks/d1/review')
    expect(within(modes).getByRole('link', { name: /Học mới/ })).toHaveAttribute('href', '/decks/d1/learn')
    expect(within(modes).getByRole('button', { name: /Ôn sớm/ })).toBeDisabled()
    expect(within(modes).getByRole('link', { name: 'Tự phát' })).toHaveAttribute('href', '/decks/d1/auto-play')
  })

  it('manages the deck from rows and closes before a dialog opens (ACT-C-DECK-LIST-DETAIL-MANAGE)', async () => {
    const onDelete = vi.fn()
    const onCopy = vi.fn()
    await renderWithRouter(<DeckActionsMenu {...props({ onDelete, onCopy })} />)
    const trigger = await screen.findByRole('button', { name: 'Thao tác cho Món ăn Hàn Quốc' })
    await userEvent.click(trigger)
    const sheet = await screen.findByRole('dialog')
    expect(within(sheet).getByRole('link', { name: 'Sửa thông tin' })).toHaveAttribute('href', '/decks/d1/edit')
    expect(within(sheet).getByRole('button', { name: /Tạo bộ con/ })).toBeDisabled()
    await userEvent.click(within(sheet).getByRole('button', { name: 'Sao chép bộ thẻ' }))
    expect(onCopy).toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await userEvent.click(trigger)
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xoá bộ thẻ' }))
    expect(onDelete).toHaveBeenCalled()
  })
})
