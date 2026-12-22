import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { CuratedRoot } from '../data/curated-roots-admin'

import { CuratedDecksScreen } from './curated-decks-screen'

const roots = vi.hoisted(() => ({ listCuratedRootsPage: vi.fn() }))
const decks = vi.hoisted(() => ({ listLanguages: vi.fn(), saveCuratedDeck: vi.fn(), importCuratedTree: vi.fn() }))
const content = vi.hoisted(() => ({ listSources: vi.fn(), listTags: vi.fn() }))
const client = vi.hoisted(() => ({}))
const toast = vi.hoisted(() => ({ add: vi.fn() }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => toast }))
vi.mock('../data/curated-roots-admin', () => roots)
vi.mock('../data/curated-decks-admin', () => decks)
vi.mock('../data/content-admin', () => content)

const root = (id: string, change: Partial<CuratedRoot['deck']> = {}, subDecks = 0): CuratedRoot => ({
  deck: { id, firstLanguageId: 3, secondLanguageId: 2, firstName: `Bộ ${id}`, secondName: '', status: 'draft', version: 1, sourceId: 's1', cardCount: 10, tagIds: [], updatedAt: '2026-12-09T03:00:00Z', parentId: null, ...change },
  subDecks,
  cards: 10,
})

beforeEach(() => {
  vi.resetAllMocks()
  decks.listLanguages.mockResolvedValue([{ id: 2, name: 'Vietnamese' }, { id: 3, name: 'Korean' }])
  content.listSources.mockResolvedValue([{ id: 's1', name: 'MemoX', author: null, url: null, license: 'self_authored', licenseNote: null, archived: false }])
  content.listTags.mockResolvedValue([])
})

describe('CuratedDecksScreen (SCR-A-CONTENT-DECKS)', () => {
  it('lists the top decks with status and counts, each opening its page (ST-A-CONTENT-DECKS-LOADED, ACT-A-CONTENT-DECKS-OPEN)', async () => {
    roots.listCuratedRootsPage.mockResolvedValue({ rows: [root('a', {}, 2), root('b', { status: 'published' })], total: 2 })
    const { container } = await renderWithRouter(<CuratedDecksScreen onOpen={vi.fn()} />, '/admin/content/decks')
    const table = await screen.findByRole('table', { name: 'Bộ thẻ mẫu' })
    assertScreenContracts(container)
    expect(within(table).getByRole('link', { name: 'Bộ a' })).toHaveAttribute('href', '/admin/content/decks/a')
    expect(within(table).getByText('10 thẻ · 2 bộ con')).toBeInTheDocument()
    expect(within(table).getByText('Đã xuất bản')).toBeInTheDocument()
  })

  it('says when there is none (ST-A-CONTENT-DECKS-EMPTY)', async () => {
    roots.listCuratedRootsPage.mockResolvedValue({ rows: [], total: 0 })
    await renderWithRouter(<CuratedDecksScreen onOpen={vi.fn()} />, '/admin/content/decks')
    expect(await screen.findByText('Chưa có bộ thẻ mẫu nào.')).toBeInTheDocument()
  })

  it('creates a draft: two same languages and a missing source are said, then it opens (ACT-A-CONTENT-DECKS-ADD, ST-A-CURATED-DECK-FORM-VALIDATION)', async () => {
    roots.listCuratedRootsPage.mockResolvedValue({ rows: [], total: 0 })
    decks.saveCuratedDeck.mockResolvedValue('new-deck')
    const onOpen = vi.fn()
    await renderWithRouter(<CuratedDecksScreen onOpen={onOpen} />, '/admin/content/decks')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Tạo bộ thẻ mẫu' })).toBeEnabled())
    await userEvent.click(screen.getByRole('button', { name: 'Tạo bộ thẻ mẫu' }))
    const dialog = screen.getByRole('dialog', { name: 'Bộ thẻ mẫu mới' })
    assertScreenContracts(dialog)
    await userEvent.type(within(dialog).getByLabelText('Tên (mặt 1)'), 'Sân bay')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    expect(decks.saveCuratedDeck).not.toHaveBeenCalled()
    await userEvent.click(within(dialog).getByRole('combobox', { name: 'Nguồn' }))
    await userEvent.click(await screen.findByRole('option', { name: 'MemoX' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith('new-deck'))
    expect(decks.saveCuratedDeck).toHaveBeenCalledWith(client, expect.objectContaining({ id: null, firstLanguageId: 3, secondLanguageId: 2, firstName: 'Sân bay', sourceId: 's1' }))
  })

  it('imports a whole tree from a file and opens its top deck; a refusal says nothing was made (ACT-A-CONTENT-DECKS-IMPORT-TREE, ST-A-CURATED-TREE-IMPORT-SUCCESS, -FAILED)', async () => {
    roots.listCuratedRootsPage.mockResolvedValue({ rows: [], total: 0 })
    decks.importCuratedTree.mockRejectedValueOnce(new Error('down')).mockResolvedValue('top-deck')
    const onOpen = vi.fn()
    const user = userEvent.setup({ applyAccept: false })
    await renderWithRouter(<CuratedDecksScreen onOpen={onOpen} />, '/admin/content/decks')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Nhập bộ thẻ' })).toBeEnabled())
    await user.click(screen.getByRole('button', { name: 'Nhập bộ thẻ' }))
    const dialog = screen.getByRole('dialog', { name: 'Nhập bộ thẻ mẫu từ tệp' })
    assertScreenContracts(dialog)
    await user.upload(dialog.querySelector('input[type="file"]') as HTMLInputElement, new File([new TextEncoder().encode('#Topik,\n*Bài 1,\n사과,quả táo\n')], 'topik.csv', { type: 'text/csv' }))
    await user.click(within(dialog).getByRole('combobox', { name: 'Nguồn' }))
    await user.click(await screen.findByRole('option', { name: 'MemoX' }))
    const confirm = await within(dialog).findByRole('button', { name: 'Nhập 2 bộ, 1 thẻ' })
    await user.click(confirm)
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Không nhập được bộ thẻ. Không có gì được tạo.', type: 'error' })))
    expect(onOpen).not.toHaveBeenCalled()
    await user.click(confirm)
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith('top-deck'))
    expect(decks.importCuratedTree).toHaveBeenLastCalledWith(client, expect.arrayContaining([expect.objectContaining({ firstName: 'Topik' })]), expect.objectContaining({ firstLanguageId: 3, secondLanguageId: 2, sourceId: 's1' }))
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã nhập 2 bộ, 1 thẻ', type: 'success' }))
  })
})
