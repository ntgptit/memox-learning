import { zodResolver } from '@hookform/resolvers/zod'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useForm } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'

import type { CardSideName } from '@/features/catalogue'
import type { MessageId } from '@/l10n/messages'

import { renderWithIntl } from '../../../../tests/render'
import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import { cardFormSchema, toFormValues, type CardFormValues } from '../domain/card-form-schema'

import { CardEditorDialogs, type CardEditorDialogsProps } from './card-editor-dialogs'
import { CardFormView, type CardFormViewProps } from './card-form-view'

const SIDES = { first: { name: 'Korean', code: 'ko', genders: [] }, second: { name: 'Vietnamese', code: 'vi', genders: [] } }

function Harness({ onSubmit = vi.fn(), onSaveAndClose, mode = 'new', duplicates = new Set(), addedCount = 0, notice = null, menu }: { onSubmit?: (values: CardFormValues) => void; onSaveAndClose?: CardFormViewProps['onSaveAndClose']; mode?: 'new' | 'edit'; duplicates?: ReadonlySet<CardSideName>; addedCount?: number; notice?: MessageId | null; menu?: CardFormViewProps['menu'] }) {
  const form = useForm<CardFormValues>({ resolver: zodResolver(cardFormSchema), defaultValues: toFormValues(undefined) })
  return (
    <CardFormView
      mode={mode}
      form={form}
      deckId="d1"
      deckName="Món ăn Hàn Quốc"
      sides={SIDES}
      partsOfSpeech={[{ id: 1, name: 'n.' }]}
      duplicates={duplicates}
      submitting={false}
      addedCount={addedCount}
      notice={notice}
      onSubmit={onSubmit}
      onSaveAndClose={onSaveAndClose}
      menu={menu}
    />
  )
}

describe('CardFormView (S18, SCR-C-CARD-NEW, SCR-C-CARD-EDIT)', () => {
  it('asks for the text of both sides (ST-C-CARD-NEW-VALIDATION)', async () => {
    const onSubmit = vi.fn()
    await renderWithRouter(<Harness onSubmit={onSubmit} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm thẻ' }))
    expect(await screen.findAllByText('Nhập nội dung cho mặt này.')).toHaveLength(2)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('adds a card with word, Tab, meaning, Enter (ACT-C-CARD-NEW-ADD, -SHORTCUT; defect 2026-11-28-card-details-toggle-breaks-fast-entry)', async () => {
    const onSubmit = vi.fn()
    await renderWithRouter(<Harness onSubmit={onSubmit} />)
    const word = await screen.findByRole('textbox', { name: 'Mặt trước · Korean' })
    expect(word).toHaveAttribute('lang', 'ko')
    await userEvent.type(word, '냉면')
    await userEvent.tab()
    expect(screen.getByRole('textbox', { name: 'Mặt sau · Vietnamese' })).toHaveFocus()
    await userEvent.keyboard('mì lạnh{Enter}')
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({ first: { text: '냉면' }, second: { text: 'mì lạnh' } })
  })

  it('adds on Ctrl+Enter and ignores repeat or open dialogs', async () => {
    const onSubmit = vi.fn()
    await renderWithRouter(<Harness onSubmit={onSubmit} />)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Mặt trước · Korean' }), '냉면')
    await userEvent.type(screen.getByRole('textbox', { name: 'Mặt sau · Vietnamese' }), 'mì lạnh')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, repeat: true, bubbles: true }))
    expect(onSubmit).not.toHaveBeenCalled()
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    document.body.appendChild(dialog)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }))
    expect(onSubmit).not.toHaveBeenCalled()
    dialog.remove()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
  })

  it('saves and goes back with the second button (new mode)', async () => {
    const onSaveAndClose = vi.fn()
    await renderWithRouter(<Harness onSaveAndClose={onSaveAndClose} />)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Mặt trước · Korean' }), '냉면')
    await userEvent.type(screen.getByRole('textbox', { name: 'Mặt sau · Vietnamese' }), 'mì lạnh')
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thẻ' }))
    expect(onSaveAndClose).toHaveBeenCalled()
  })

  it('previews the front on the study card', async () => {
    await renderWithRouter(<Harness />)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Mặt trước · Korean' }), '냉면')
    const preview = screen.getByRole('complementary', { name: 'Xem trước mặt trước' })
    expect(within(preview).getByText('냉면')).toHaveAttribute('lang', 'ko')
  })

  it('warns of a duplicate without blocking (ST-C-CARD-NEW-DUPLICATE)', async () => {
    await renderWithRouter(<Harness duplicates={new Set(['first'])} />)
    expect(await screen.findByText('Đã có thẻ cùng nội dung ở mặt này. Bạn vẫn có thể lưu.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Thêm thẻ' })).toBeEnabled()
  })

  it('stops when the deck holds sub-decks (ST-C-CARD-NEW-HAS-SUBDECKS)', async () => {
    await renderWithRouter(<Harness notice="card.editScreen.hasSubDecks" />)
    expect(await screen.findByText(/bộ thẻ này có bộ con/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Thêm thẻ' })).toBeDisabled()
  })

  it('folds the details of both sides away (part of speech, reading, example, note)', async () => {
    await renderWithRouter(<Harness />)
    expect(screen.queryByRole('textbox', { name: 'Phiên âm' })).not.toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: /Phiên âm, ví dụ, ghi chú, loại từ/ }))
    expect(screen.getAllByRole('textbox', { name: 'Phiên âm' })).toHaveLength(2)
  })

  it('offers exclude, move, learn again and delete in edit mode (ACT-C-CARD-EDIT-MENU, -EXCLUDE, -MOVE, -RELEARN, -DELETE)', async () => {
    const menu = { excluded: false, onExcludedChange: vi.fn(), onMove: vi.fn(), onRelearn: vi.fn(), onDelete: vi.fn() }
    await renderWithRouter(<Harness mode="edit" menu={menu} />)
    expect(await screen.findByRole('link', { name: 'Huỷ' })).toHaveAttribute('href', '/decks/d1')
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác với thẻ' }))
    await userEvent.click(await screen.findByRole('menuitemcheckbox', { name: 'Loại khỏi ôn tập' }))
    expect(menu.onExcludedChange).toHaveBeenCalledWith(true, expect.anything())
  })

  it('frames header deck label, form card, centered sticky preview and thumb-friendly action dock in Operate Bento surfaces', async () => {
    const { container } = await renderWithRouter(<Harness addedCount={2} />)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Mặt trước · Korean' }), '비빔밥')
    await userEvent.type(screen.getByRole('textbox', { name: 'Mặt sau · Vietnamese' }), 'cơm trộn')
    assertScreenContracts(container)
    expect(container.firstElementChild).toHaveClass('bg-surface-tint')
    expect(container.querySelector('[data-part="cl"]')).toHaveClass('bg-surface-raised')
    const headerChip = container.querySelector('[data-part="cl/chip"]')
    expect(headerChip?.tagName).toBe('P')
    expect(headerChip).toHaveAttribute('data-free-name', '')
    expect(headerChip).toHaveClass('truncate', 'text-pillar-vocab-foreground')
    expect(headerChip).toHaveTextContent('Món ăn Hàn Quốc')
    expect(container.querySelector('[data-part="ftwo/fstack"]')?.parentElement).toHaveClass('bg-surface-raised')
    const preview = screen.getByRole('complementary', { name: 'Xem trước mặt trước' })
    expect(preview).toHaveClass('bg-surface-raised', 'shadow-popover-elevated')
    expect(within(preview).getByText('Xem trước mặt trước')).toBeInTheDocument()
    expect(within(preview).getByText('비빔밥')).toBeInTheDocument()
    expect(within(preview).getByText(/cơm trộn/)).toBeInTheDocument()
    expect(container.querySelector('[data-part="ftwo/sticky/fc"]')?.parentElement).toHaveClass('items-center', 'justify-center')
    const actbar = container.querySelector('[data-part="actbar"]')
    expect(actbar).toHaveClass('bg-surface-raised')
    expect(actbar?.querySelector('[data-slot="action-group"]')).toHaveClass('w-full', 'justify-between', 'md:w-auto', 'md:justify-end')
    expect(screen.getByRole('status')).toHaveTextContent('Đã thêm 2 thẻ')
  })
})

function dialogs(overrides: Partial<CardEditorDialogsProps> = {}): CardEditorDialogsProps {
  return {
    dialog: null,
    pending: false,
    onClose: vi.fn(),
    moveTargets: [{ id: 'd2', name: 'Món chay' }],
    dirty: false,
    onMove: vi.fn(),
    onRelearn: vi.fn(),
    onDelete: vi.fn(),
    leaving: false,
    leavingDuplicate: false,
    onStay: vi.fn(),
    onLeave: vi.fn(),
    ...overrides,
  }
}

describe('CardEditorDialogs', () => {
  it('asks before deleting the card (ST-C-CARD-EDIT-DELETE)', async () => {
    const onDelete = vi.fn()
    renderWithIntl(<CardEditorDialogs {...dialogs({ dialog: 'delete', onDelete })} />)
    const dialog = await screen.findByRole('alertdialog', { name: 'Xoá thẻ này?' })
    assertScreenContracts(dialog)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xoá thẻ' }))
    expect(onDelete).toHaveBeenCalled()
  })

  it('asks before relearning the card (SCR-C-CARD-RELEARN)', async () => {
    const onRelearn = vi.fn()
    renderWithIntl(<CardEditorDialogs {...dialogs({ dialog: 'relearn', onRelearn })} />)
    const dialog = await screen.findByRole('alertdialog', { name: 'Học lại 1 thẻ?' })
    assertScreenContracts(dialog)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Học lại' }))
    expect(onRelearn).toHaveBeenCalled()
  })

  it('says there is nowhere to move when no deck of the pair can take it (ST-C-CARD-MOVE-NONE)', async () => {
    renderWithIntl(<CardEditorDialogs {...dialogs({ dialog: 'move', moveTargets: [] })} />)
    const dialog = await screen.findByRole('dialog', { name: 'Chuyển sang bộ thẻ khác' })
    assertScreenContracts(dialog)
    expect(within(dialog).getByText('Chưa có bộ thẻ nào khác cùng cặp ngôn ngữ để chuyển tới.')).toBeInTheDocument()
  })

  it('warns that moving drops unsaved changes (ST-C-CARD-MOVE-UNSAVED)', async () => {
    renderWithIntl(<CardEditorDialogs {...dialogs({ dialog: 'move', dirty: true })} />)
    const dialog = await screen.findByRole('dialog', { name: 'Chuyển sang bộ thẻ khác' })
    assertScreenContracts(dialog)
    expect(within(dialog).getByText(/Chuyển bộ thẻ thì các thay đổi này bị bỏ/)).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Bỏ thay đổi và chuyển' })).toBeDisabled()
  })

  it('asks before leaving with unsaved changes (SCR-C-UNSAVED-GUARD, ACT-C-UNSAVED-GUARD-DISCARD)', async () => {
    const onLeave = vi.fn()
    renderWithIntl(<CardEditorDialogs {...dialogs({ leaving: true, onLeave })} />)
    const dialog = await screen.findByRole('alertdialog', { name: 'Bỏ thay đổi?' })
    assertScreenContracts(dialog)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Bỏ thay đổi' }))
    expect(onLeave).toHaveBeenCalled()
  })
})
