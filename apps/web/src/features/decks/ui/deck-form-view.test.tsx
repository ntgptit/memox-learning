import { zodResolver } from '@hookform/resolvers/zod'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useForm } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'

import type { MessageId } from '@/l10n/messages'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import { deckFormSchema, toFormValues, type DeckFormValues } from '../domain/deck-form-schema'

import { DeckFormView } from './deck-form-view'

const LANGUAGES = [
  { id: '1', label: 'Korean', code: 'ko' },
  { id: '2', label: 'Vietnamese', code: 'vi' },
]

function Harness({ initial, onSubmit, languagesLocked = false, notice = null, mode = 'create', deckId = null }: { initial?: Partial<DeckFormValues>; onSubmit: (values: DeckFormValues) => void; languagesLocked?: boolean; notice?: MessageId | null; mode?: 'create' | 'edit'; deckId?: string | null }) {
  const form = useForm<DeckFormValues>({ resolver: zodResolver(deckFormSchema), defaultValues: { ...toFormValues(undefined), ...initial } })
  return (
    <DeckFormView
      mode={mode}
      form={form}
      languages={LANGUAGES}
      parents={[{ id: 'p1', label: 'TOPIK II' }]}
      languagesLocked={languagesLocked}
      submitting={false}
      onSubmit={onSubmit}
      backDeckId={null}
      notice={notice}
      previewMeta="Chưa có thẻ"
      previewTerms={[]}
      previewSeedId={deckId ?? 'new-deck'}
      deckId={deckId}
    />
  )
}

describe('DeckFormView (S17, SCR-C-DECK-CREATE, SCR-C-DECK-EDIT)', () => {
  it('chooses a picture: the preview cover draws it and the form sends it (ACT-C-DECK-CREATE-PICTURE, ST-C-DECK-CREATE-PICTURE-OPEN)', async () => {
    const onSubmit = vi.fn()
    const { container } = await renderWithRouter(<Harness onSubmit={onSubmit} initial={{ firstName: 'Bộ mới', firstLanguageId: '1', secondLanguageId: '2' }} />)
    await userEvent.click(await screen.findByRole('button', { name: /Hình minh hoạ/ }))
    await userEvent.click(screen.getByRole('radio', { name: 'Xe buýt' }))
    expect(container.querySelector('aside [data-slot="cover-illustration"]')).toHaveAttribute('data-key', '30')
    await userEvent.click(screen.getByRole('button', { name: 'Tạo bộ thẻ' }))
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ illustrationKey: 30 }), expect.anything())
  })

  it('edits a deck from its stored picture and back to the default (ACT-C-DECK-EDIT-PICTURE, ST-C-DECK-EDIT-PICTURE-OPEN)', async () => {
    const onSubmit = vi.fn()
    await renderWithRouter(<Harness mode="edit" deckId="deck-9" onSubmit={onSubmit} initial={{ firstName: 'Bộ cũ', firstLanguageId: '1', secondLanguageId: '2', illustrationKey: 7 }} />)
    await userEvent.click(await screen.findByRole('button', { name: /Hình minh hoạ/ }))
    expect(screen.getAllByRole('radio').find((radio) => radio.getAttribute('aria-checked') === 'true')).not.toHaveAccessibleName(/Mặc định/)
    await userEvent.click(screen.getByRole('radio', { name: /Mặc định/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ illustrationKey: null }), expect.anything())
  })

  it('says what is missing and does not submit (ST-C-DECK-CREATE-VALIDATION)', async () => {
    const onSubmit = vi.fn()
    await renderWithRouter(<Harness onSubmit={onSubmit} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Tạo bộ thẻ' }))
    expect(await screen.findByText('Nhập tên bộ thẻ.')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Tên bộ thẻ' })).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getAllByText('Chọn ngôn ngữ.')).toHaveLength(2)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('creates with the name, the two languages swapped and the root as parent (ACT-C-DECK-CREATE-SUBMIT, -SWAP)', async () => {
    const onSubmit = vi.fn()
    await renderWithRouter(<Harness onSubmit={onSubmit} initial={{ firstLanguageId: '1', secondLanguageId: '2' }} />)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Tên bộ thẻ' }), 'Món ăn đường phố')
    await userEvent.click(screen.getByRole('button', { name: 'Đảo hai ngôn ngữ' }))
    await userEvent.click(screen.getByRole('button', { name: 'Tạo bộ thẻ' }))
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ firstName: 'Món ăn đường phố', firstLanguageId: '2', secondLanguageId: '1', parentId: '__root__' }), expect.anything())
  })

  it('names the languages in the interface language, not by their catalogue name (defect 2026-12-10-deck-form-language-names-from-database-again)', async () => {
    await renderWithRouter(<Harness onSubmit={vi.fn()} initial={{ firstLanguageId: '1', secondLanguageId: '2' }} />)
    expect(await screen.findByRole('combobox', { name: 'Ngôn ngữ từ vựng (mặt trước)' })).toHaveTextContent('Tiếng Hàn')
    expect(screen.getByRole('combobox', { name: 'Ngôn ngữ nghĩa (mặt sau)' })).toHaveTextContent('Tiếng Việt')
    expect(screen.queryByText('Korean')).not.toBeInTheDocument()
  })

  it('shows the short side names over the two language boxes at the large text size, so both labels keep one line', async () => {
    await renderWithRouter(<Harness onSubmit={vi.fn()} initial={{ firstLanguageId: '1', secondLanguageId: '2' }} />)
    for (const [long, short] of [['Ngôn ngữ từ vựng (mặt trước)', 'Mặt trước'], ['Ngôn ngữ nghĩa (mặt sau)', 'Mặt sau']]) {
      expect(await screen.findByText(long!)).toHaveClass('large-type:hidden')
      expect(screen.getByText(short!)).toHaveClass('hidden', 'large-type:inline')
    }
  })

  it('previews the cover with the default picture, seeded like its tone (ADR 0008)', async () => {
    const { container } = await renderWithRouter(<Harness onSubmit={vi.fn()} />)
    await screen.findByRole('textbox', { name: 'Tên bộ thẻ' })
    expect(container.querySelector('[data-slot="deck-cover"] [data-slot="cover-illustration"]')).not.toBeNull()
  })

  it('keeps the details folded until asked (ACT-C-DECK-CREATE-DETAILS)', async () => {
    await renderWithRouter(<Harness onSubmit={vi.fn()} />)
    expect(screen.queryByRole('textbox', { name: 'Tác giả' })).not.toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: /Thông tin thêm/ }))
    expect(screen.getByRole('textbox', { name: 'Tác giả' })).toBeInTheDocument()
  })

  it('locks the languages of a deck with sub-decks (ST-C-DECK-EDIT-PARENT-LOCKED)', async () => {
    await renderWithRouter(<Harness mode="edit" onSubmit={vi.fn()} languagesLocked initial={{ firstName: 'TOPIK', firstLanguageId: '1', secondLanguageId: '2' }} />)
    expect(await screen.findByText('Không đổi được khi bộ thẻ có bộ con.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Đảo hai ngôn ngữ' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Lưu thay đổi' })).toBeEnabled()
  })

  it('stops before it starts when there is no language on the device (ST-C-DECK-CREATE-NO-LANGUAGES)', async () => {
    await renderWithRouter(<Harness onSubmit={vi.fn()} notice="deck.create.noLanguages" />)
    expect(await screen.findByText(/Chưa có danh sách ngôn ngữ trên máy này/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tạo bộ thẻ' })).toBeDisabled()
  })

  it('previews the cover with the chosen pair and the name', async () => {
    await renderWithRouter(<Harness onSubmit={vi.fn()} initial={{ firstName: 'Món ăn đường phố', firstLanguageId: '1', secondLanguageId: '2' }} />)
    const preview = await screen.findByRole('complementary', { name: 'Xem trước' })
    expect(preview).toHaveTextContent('KO → VI')
    expect(preview).toHaveTextContent('Món ăn đường phố')
  })

  it('submits on Ctrl+Enter unless a dialog is open', async () => {
    const onSubmit = vi.fn()
    await renderWithRouter(<Harness onSubmit={onSubmit} initial={{ firstName: 'Bộ phím tắt', firstLanguageId: '1', secondLanguageId: '2' }} />)
    await screen.findByRole('textbox', { name: 'Tên bộ thẻ' })
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'alertdialog')
    document.body.appendChild(dialog)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }))
    expect(onSubmit).not.toHaveBeenCalled()
    dialog.remove()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }))
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
  })

  it('leads back to the list with Huỷ (ACT-C-DECK-CREATE-BACK)', async () => {
    await renderWithRouter(<Harness onSubmit={vi.fn()} />)
    expect(await screen.findByRole('link', { name: 'Huỷ' })).toHaveAttribute('href', '/decks')
  })

  it('frames the form, sticky preview and action dock on raised Bento cards over the tinted canvas', async () => {
    const { container } = await renderWithRouter(<Harness onSubmit={vi.fn()} initial={{ firstName: 'Từ vựng TOPIK', firstLanguageId: '1', secondLanguageId: '2' }} />)
    await screen.findByRole('textbox', { name: 'Tên bộ thẻ' })
    assertScreenContracts(container)
    expect(container.firstElementChild).toHaveClass('bg-surface-tint')
    expect(container.querySelector('[data-part="ftwo/fstack"]')?.parentElement).toHaveClass('bg-surface-raised')
    expect(screen.getByRole('complementary', { name: 'Xem trước' })).toHaveClass('bg-surface-raised', 'shadow-popover-elevated')
    const actbar = container.querySelector('[data-part="actbar"]')
    expect(actbar).toHaveClass('bg-surface-raised')
    expect(actbar?.querySelector('[data-slot="action-group"]')).toHaveClass('w-full', 'justify-between', 'md:w-auto', 'md:justify-end')
  })
})
