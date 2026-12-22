import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { CuratedDeckDetail } from '../data/curated-decks-admin'

import { CuratedDeckScreen } from './curated-deck-screen'

const rpc = vi.hoisted(() => ({
  getCuratedDeck: vi.fn(),
  listCuratedDecks: vi.fn(),
  listLanguages: vi.fn(),
  saveCuratedDeck: vi.fn(),
  saveCuratedCard: vi.fn(),
  deleteCuratedCard: vi.fn(),
  deleteCuratedDeck: vi.fn(),
  setCuratedDeckStatus: vi.fn(),
  moveCuratedDeck: vi.fn(),
  importCuratedCards: vi.fn(),
}))
const content = vi.hoisted(() => ({ listSources: vi.fn(), listTags: vi.fn() }))
const state = vi.hoisted(() => ({ admin: true }))
const client = vi.hoisted(() => ({}))
const toast = vi.hoisted(() => ({ add: vi.fn() }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => toast }))
vi.mock('@/features/auth', () => ({ usePermission: (permission: string) => permission === 'curated.manage' && state.admin }))
vi.mock('../data/curated-decks-admin', () => rpc)
vi.mock('../data/content-admin', () => content)

const deck = (change: Partial<CuratedDeckDetail> = {}): CuratedDeckDetail => ({
  id: 'd1',
  firstLanguageId: 3,
  secondLanguageId: 2,
  firstName: 'Chào hỏi',
  secondName: '',
  description: '',
  sourceId: 's1',
  status: 'draft',
  version: 1,
  updatedAt: '2026-12-09T03:00:00Z',
  tagIds: [],
  parentId: null,
  rootId: 'd1',
  tree: [{ id: 'd1', parentId: null, firstName: 'Chào hỏi', secondName: '', cardCount: 1 }],
  cards: [{ id: 'c1', position: 1, firstText: '안녕하세요', firstTranscription: null, firstExample: null, firstNote: null, secondText: 'Xin chào', secondTranscription: null, secondExample: null, secondNote: null }],
  ...change,
})

beforeEach(() => {
  vi.resetAllMocks()
  state.admin = true
  rpc.listCuratedDecks.mockResolvedValue([])
  rpc.listLanguages.mockResolvedValue([{ id: 2, name: 'Vietnamese' }, { id: 3, name: 'Korean' }])
  content.listSources.mockResolvedValue([{ id: 's1', name: 'MemoX', author: null, url: null, license: 'self_authored', licenseNote: null, archived: false }])
  content.listTags.mockResolvedValue([])
})

const render = () => renderWithRouter(<CuratedDeckScreen deckId="d1" onLeave={vi.fn()} />, '/admin/content/decks/d1')

describe('CuratedDeckScreen (SCR-A-CURATED-DECK)', () => {
  it('shows the deck, its facts and cards, and sends a draft for review (ST-A-CURATED-DECK-LOADED, -DRAFT, ACT-A-CURATED-DECK-SUBMIT)', async () => {
    rpc.getCuratedDeck.mockResolvedValue(deck())
    rpc.setCuratedDeckStatus.mockResolvedValue(undefined)
    const { container } = await render()
    expect(await screen.findByRole('heading', { name: 'Chào hỏi', level: 1 })).toBeInTheDocument()
    assertScreenContracts(container)
    expect(screen.getByText('안녕하세요')).toBeInTheDocument()
    expect(await screen.findByText('Korean → Vietnamese')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Gửi duyệt' }))
    await waitFor(() => expect(rpc.setCuratedDeckStatus).toHaveBeenCalledWith(client, 'd1', 'review'))
  })

  it('waits for an admin to publish a deck in review (ST-A-CURATED-DECK-REVIEW)', async () => {
    state.admin = false
    rpc.getCuratedDeck.mockResolvedValue(deck({ status: 'review' }))
    await render()
    expect(await screen.findByRole('button', { name: 'Xuất bản' })).toBeDisabled()
    expect(screen.getByText('Chỉ quản trị viên mới xuất bản được bộ thẻ này.')).toBeInTheDocument()
  })

  it('says there is no card yet and holds the review until there is one (ST-A-CURATED-DECK-EMPTY)', async () => {
    rpc.getCuratedDeck.mockResolvedValue(deck({ cards: [], tree: [{ id: 'd1', parentId: null, firstName: 'Chào hỏi', secondName: '', cardCount: 0 }] }))
    await render()
    expect(await screen.findByText('Chưa có thẻ nào.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Gửi duyệt' })).toBeDisabled()
  })

  it('says a deck that is gone, and a failed read with a retry (ST-A-CURATED-DECK-NOT-FOUND, -ERROR)', async () => {
    rpc.getCuratedDeck.mockResolvedValueOnce(null)
    const first = await render()
    expect(await screen.findByText('Không tìm thấy bộ thẻ này.')).toBeInTheDocument()
    first.unmount()
    rpc.getCuratedDeck.mockRejectedValueOnce(new Error('down')).mockResolvedValue(deck())
    await render()
    await userEvent.click(await screen.findByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByRole('heading', { name: 'Chào hỏi', level: 1 })).toBeInTheDocument()
  })

  it('adds a card: a side without text is said on its field, then it saves (ACT-A-CURATED-DECK-ADD-CARD, ST-A-CURATED-CARD-FORM-VALIDATION)', async () => {
    rpc.getCuratedDeck.mockResolvedValue(deck())
    rpc.saveCuratedCard.mockResolvedValue(undefined)
    await render()
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm thẻ' }))
    const dialog = screen.getByRole('dialog', { name: 'Thẻ mới' })
    assertScreenContracts(dialog)
    const [first, second] = within(dialog).getAllByLabelText('Chữ')
    await userEvent.type(first as HTMLElement, '감사합니다')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    expect(within(dialog).getByText('thiếu chữ mặt 2')).toBeInTheDocument()
    expect(second).toHaveFocus()
    await userEvent.type(second as HTMLElement, 'Cảm ơn')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(rpc.saveCuratedCard).toHaveBeenCalledWith(client, 'd1', expect.objectContaining({ id: null, firstText: '감사합니다', secondText: 'Cảm ơn' })))
  })

  it('deletes a card after asking, and words a refusal (ACT-A-CURATED-DECK-DELETE-CARD, ST-A-CURATED-DECK-ACTION-FAILED)', async () => {
    rpc.getCuratedDeck.mockResolvedValue(deck())
    rpc.deleteCuratedCard.mockRejectedValueOnce({ code: '23514' }).mockResolvedValue(undefined)
    await render()
    await userEvent.click(await screen.findByRole('button', { name: 'Thao tác với 안녕하세요' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xoá thẻ' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Xoá thẻ này?' })
    await userEvent.click(within(confirm).getByRole('button', { name: 'Xoá thẻ' }))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Không thực hiện được (cần ít nhất một thẻ, và chỉ sửa được bản nháp).', type: 'error' })))
    await userEvent.click(within(confirm).getByRole('button', { name: 'Xoá thẻ' }))
    await waitFor(() => expect(rpc.deleteCuratedCard).toHaveBeenLastCalledWith(client, 'd1', 'c1'))
  })

  it('deletes the deck from Quản lý after asking and leaves for the list (ACT-A-CURATED-DECK-DELETE)', async () => {
    rpc.getCuratedDeck.mockResolvedValue(deck())
    rpc.deleteCuratedDeck.mockResolvedValue(undefined)
    const onLeave = vi.fn()
    await renderWithRouter(<CuratedDeckScreen deckId="d1" onLeave={onLeave} />, '/admin/content/decks/d1')
    await userEvent.click(await screen.findByRole('button', { name: 'Quản lý bộ thẻ mẫu' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xoá bộ thẻ' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Xoá bộ thẻ mẫu này?' })
    await userEvent.click(within(confirm).getByRole('button', { name: 'Xoá bộ thẻ' }))
    await waitFor(() => expect(onLeave).toHaveBeenCalledWith(null))
  })
})
