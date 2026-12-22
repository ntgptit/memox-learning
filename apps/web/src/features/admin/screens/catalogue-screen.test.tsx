import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { Catalogue } from '../domain/catalogue'
import type { CatalogueState } from '../hooks/use-catalogue'

import { CatalogueScreen } from './catalogue-screen'

const state = vi.hoisted(() => ({ catalogue: { status: 'loading' } as CatalogueState, reload: vi.fn(), online: true }))
const rpc = vi.hoisted(() => ({ saveEntry: vi.fn(), saveLanguage: vi.fn(), setLanguageGenders: vi.fn(), loadCatalogue: vi.fn(), saveMediaRule: vi.fn(), deleteMediaRule: vi.fn() }))
const toast = vi.hoisted(() => ({ add: vi.fn() }))
const client = vi.hoisted(() => ({}))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/hooks/use-online-status', () => ({ useOnlineStatus: () => state.online }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => toast }))
vi.mock('../hooks/use-catalogue', () => ({ useCatalogue: () => ({ state: state.catalogue, reload: state.reload }) }))
vi.mock('../data/catalogue-admin', () => rpc)

const CATALOGUE: Catalogue = {
  languages: [
    { id: 4, code: 'ar', name: 'Arabic', nativeName: 'العربية', iso6391: 'ar', iso6393: 'ara', locale: 'ar', textDirection: 'rtl', kind: 'language', sortGroup: 1, importance: 80, isActive: true, genderIds: [1, 2], genderUsage: { 2: 3 }, usage: 5 },
    { id: 1000, code: 'de', name: 'German', nativeName: 'Deutsch', iso6391: 'de', iso6393: 'deu', locale: 'de-DE', textDirection: 'ltr', kind: 'language', sortGroup: 1, importance: 50, isActive: false, genderIds: [], genderUsage: {}, usage: 0 },
  ],
  partsOfSpeech: [{ id: 2, code: 'noun', abbreviation: 'n.', labelVi: 'Danh từ', labelEn: 'Noun', isActive: true, usage: 9 }],
  genders: [
    { id: 1, code: 'masculine', abbreviation: 'm', labelVi: 'Giống đực', labelEn: 'Masculine', isActive: true, usage: 0 },
    { id: 2, code: 'feminine', abbreviation: 'f', labelVi: 'Giống cái', labelEn: 'Feminine', isActive: true, usage: 3 },
    { id: 3, code: 'neuter', abbreviation: 'n', labelVi: 'Giống trung', labelEn: 'Neuter', isActive: true, usage: 0 },
  ],
  studyGames: [
    { id: 1, code: 'review', sortOrder: 1, usage: 40 },
    { id: 2, code: 'match', sortOrder: 2, usage: 12 },
  ],
  mediaRules: [
    { mimeType: 'image/webp', kind: 'image', extension: 'webp', maxBytes: 5242880, sniffFormat: 'webp', usage: 3 },
    { mimeType: 'audio/ogg', kind: 'audio', extension: 'ogg', maxBytes: 20971520, sniffFormat: 'ogg', usage: 0 },
  ],
}

const onTabChange = vi.fn()

beforeEach(() => {
  vi.resetAllMocks()
  state.catalogue = { status: 'ready', catalogue: CATALOGUE }
  state.online = true
  rpc.saveEntry.mockResolvedValue(1000)
  rpc.saveLanguage.mockResolvedValue(1001)
  rpc.setLanguageGenders.mockResolvedValue(undefined)
  rpc.saveMediaRule.mockResolvedValue(undefined)
  rpc.deleteMediaRule.mockResolvedValue(undefined)
})

async function openRowAction(name: string, action: string) {
  const user = userEvent.setup()
  await user.click(screen.getAllByRole('button', { name: `Thao tác với ${name}` })[0] as HTMLElement)
  await user.click(await screen.findByRole('menuitem', { name: action }))
  return user
}

describe('CatalogueScreen (SCR-A-CATALOGUE)', () => {
  it('shows the languages tab with state and usage (ST-A-CATALOGUE-LOADED)', () => {
    const { container } = renderWithIntl(<CatalogueScreen tab="languages" onTabChange={onTabChange} />)
    assertScreenContracts(container)
    expect(screen.getByRole('tab', { name: 'Ngôn ngữ', selected: true })).toBeInTheDocument()
    expect(screen.getAllByText('Tiếng Ả Rập').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Ngừng dùng').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Thêm ngôn ngữ' })).toBeInTheDocument()
  })

  it('switches tab through the route (ACT-A-CATALOGUE-TAB)', async () => {
    renderWithIntl(<CatalogueScreen tab="languages" onTabChange={onTabChange} />)
    await userEvent.click(screen.getByRole('tab', { name: 'Từ loại' }))
    expect(onTabChange).toHaveBeenCalledWith('parts-of-speech')
  })

  it('adds a part of speech, then reads the catalogue again (ACT-A-CATALOGUE-ENTRY-ADD, -ENTRY-SAVE, ST-A-CATALOGUE-SAVED)', async () => {
    const user = userEvent.setup()
    renderWithIntl(<CatalogueScreen tab="parts-of-speech" onTabChange={onTabChange} />)
    await user.click(screen.getByRole('button', { name: 'Thêm từ loại' }))
    const dialog = await screen.findByRole('dialog')
    assertScreenContracts(dialog)
    await user.type(within(dialog).getByRole('textbox', { name: 'Mã' }), 'particle')
    await user.type(within(dialog).getByRole('textbox', { name: 'Viết tắt' }), 'part.')
    await user.type(within(dialog).getByRole('textbox', { name: 'Nhãn tiếng Việt' }), 'Trợ từ')
    await user.type(within(dialog).getByRole('textbox', { name: 'Nhãn tiếng Anh' }), 'Particle')
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(rpc.saveEntry).toHaveBeenCalledWith(client, 'partOfSpeech', { id: null, code: 'particle', abbreviation: 'part.', labelVi: 'Trợ từ', labelEn: 'Particle', isActive: true }))
    expect(state.reload).toHaveBeenCalled()
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã lưu danh mục', type: 'success' }))
  })

  it('shows the field problems and sends nothing (ST-A-CATALOGUE-VALIDATION)', async () => {
    const user = userEvent.setup()
    renderWithIntl(<CatalogueScreen tab="genders" onTabChange={onTabChange} />)
    await user.click(screen.getByRole('button', { name: 'Thêm giống' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    expect(within(dialog).getByText('Nhập từ 1 đến 12 ký tự.')).toBeInTheDocument()
    expect(rpc.saveEntry).not.toHaveBeenCalled()
  })

  it('keeps the dialog and names a duplicate code (ST-A-CATALOGUE-SAVE-FAILED)', async () => {
    rpc.saveEntry.mockRejectedValue({ code: '23505', message: 'duplicate key' })
    renderWithIntl(<CatalogueScreen tab="parts-of-speech" onTabChange={onTabChange} />)
    const user = await openRowAction('Danh từ', 'Sửa')
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('textbox', { name: 'Mã' })).toBeDisabled()
    await user.clear(within(dialog).getByRole('textbox', { name: 'Nhãn tiếng Việt' }))
    await user.type(within(dialog).getByRole('textbox', { name: 'Nhãn tiếng Việt' }), 'Danh từ chung')
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Mã này đã có', type: 'error' })))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('cannot untick a gender cards use, and saves the new set (ACT-A-CATALOGUE-LANGUAGE-GENDERS, -GENDERS-SAVE)', async () => {
    renderWithIntl(<CatalogueScreen tab="languages" onTabChange={onTabChange} />)
    const user = await openRowAction('Tiếng Ả Rập', 'Chọn giống')
    const dialog = await screen.findByRole('dialog', { name: 'Giống của Tiếng Ả Rập' })
    assertScreenContracts(dialog)
    expect(within(dialog).getByRole('checkbox', { name: /Giống cái/ })).toHaveAttribute('aria-disabled', 'true')
    expect(within(dialog).getByText('3 mặt thẻ đang dùng')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('checkbox', { name: /Giống đực/ }))
    await user.click(within(dialog).getByRole('checkbox', { name: /Giống trung/ }))
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(rpc.setLanguageGenders).toHaveBeenCalledWith(client, 4, [2, 3]))
  })

  it('edits a language and keeps its code (ACT-A-CATALOGUE-LANGUAGE-EDIT, -LANGUAGE-SAVE)', async () => {
    renderWithIntl(<CatalogueScreen tab="languages" onTabChange={onTabChange} />)
    const user = await openRowAction('Tiếng Đức', 'Sửa')
    const dialog = await screen.findByRole('dialog', { name: 'Sửa ngôn ngữ' })
    assertScreenContracts(dialog)
    await user.click(within(dialog).getByRole('switch', { name: 'Đang dùng' }))
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(rpc.saveLanguage).toHaveBeenCalledWith(client, expect.objectContaining({ id: 1000, code: 'de', isActive: true, locale: 'de-DE' })))
  })

  it('offers a retry when the catalogue cannot load, and says when offline (ST-A-CATALOGUE-ERROR, -OFFLINE)', async () => {
    state.catalogue = { status: 'error' }
    state.online = false
    renderWithIntl(<CatalogueScreen tab="languages" onTabChange={onTabChange} />)
    expect(screen.getAllByText('Không tải được danh mục.').length).toBeGreaterThan(0)
    await userEvent.click(screen.getAllByRole('button', { name: 'Thử lại' })[0] as HTMLElement)
    expect(state.reload).toHaveBeenCalled()
  })

  it('lists the study games read only, in their order (ADM-CAT-07)', () => {
    renderWithIntl(<CatalogueScreen tab="games" onTabChange={onTabChange} />)
    expect(screen.getByText('Các trò chơi ôn tập mà mọi người học dùng chung.')).toBeInTheDocument()
    expect(screen.queryByText(/chỉ ngừng dùng/)).not.toBeInTheDocument()
    expect(screen.getAllByText('Xem lại').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Ghép đôi').length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /^Thêm/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Thao tác với/ })).not.toBeInTheDocument()
  })

  it('adds a media type with a format of its kind (ACT-A-CATALOGUE-MEDIA-ADD, -MEDIA-SAVE)', async () => {
    const user = userEvent.setup()
    renderWithIntl(<CatalogueScreen tab="media" onTabChange={onTabChange} />)
    expect(screen.getByText(/Loại tệp được phép tải lên/)).toBeInTheDocument()
    expect(screen.queryByText(/chỉ ngừng dùng/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Thêm loại tệp' }))
    const dialog = await screen.findByRole('dialog')
    assertScreenContracts(dialog)
    await user.type(within(dialog).getByRole('textbox', { name: 'Loại MIME' }), 'image/svg+xml')
    await user.type(within(dialog).getByRole('textbox', { name: 'Đuôi tệp' }), 'png')
    await user.click(within(dialog).getByRole('combobox', { name: 'Định dạng kiểm nội dung' }))
    await user.click(await screen.findByRole('option', { name: 'png' }))
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    expect(within(dialog).getByText(/Loại MIME đúng của định dạng đã chọn/)).toBeInTheDocument()
    expect(rpc.saveMediaRule).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole('combobox', { name: 'Loại tệp' }))
    await user.click(await screen.findByRole('option', { name: 'Âm thanh' }))
    await user.clear(within(dialog).getByRole('textbox', { name: 'Loại MIME' }))
    await user.type(within(dialog).getByRole('textbox', { name: 'Loại MIME' }), 'audio/x-wav')
    await user.clear(within(dialog).getByRole('textbox', { name: 'Đuôi tệp' }))
    await user.type(within(dialog).getByRole('textbox', { name: 'Đuôi tệp' }), 'wav')
    await user.click(within(dialog).getByRole('combobox', { name: 'Định dạng kiểm nội dung' }))
    await user.click(await screen.findByRole('option', { name: 'wav' }))
    await user.clear(within(dialog).getByRole('textbox', { name: 'Giới hạn (MB)' }))
    await user.type(within(dialog).getByRole('textbox', { name: 'Giới hạn (MB)' }), '2')
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(rpc.saveMediaRule).toHaveBeenCalledWith(client, { mimeType: 'audio/x-wav', kind: 'audio', extension: 'wav', maxBytes: 2097152, sniffFormat: 'wav' }))
  })

  it('changes only the limit of an existing type (ACT-A-CATALOGUE-MEDIA-EDIT)', async () => {
    renderWithIntl(<CatalogueScreen tab="media" onTabChange={onTabChange} />)
    const user = await openRowAction('image/webp', 'Đổi giới hạn')
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('textbox', { name: 'Loại MIME' })).toBeDisabled()
    await user.clear(within(dialog).getByRole('textbox', { name: 'Giới hạn (MB)' }))
    await user.type(within(dialog).getByRole('textbox', { name: 'Giới hạn (MB)' }), '8')
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(rpc.saveMediaRule).toHaveBeenCalledWith(client, expect.objectContaining({ mimeType: 'image/webp', maxBytes: 8388608 })))
  })

  it('offers delete only for an unused type and asks first (ACT-A-CATALOGUE-MEDIA-DELETE, -MEDIA-DELETE-CONFIRM)', async () => {
    const user = userEvent.setup()
    renderWithIntl(<CatalogueScreen tab="media" onTabChange={onTabChange} />)
    await user.click(screen.getAllByRole('button', { name: 'Thao tác với image/webp' })[0] as HTMLElement)
    expect(screen.queryByRole('menuitem', { name: 'Xoá' })).not.toBeInTheDocument()
    await user.keyboard('{Escape}')
    await user.click(screen.getAllByRole('button', { name: 'Thao tác với audio/ogg' })[0] as HTMLElement)
    await user.click(await screen.findByRole('menuitem', { name: 'Xoá' }))
    const confirm = await screen.findByRole('alertdialog')
    assertScreenContracts(confirm)
    expect(rpc.deleteMediaRule).not.toHaveBeenCalled()
    await user.click(within(confirm).getByRole('button', { name: 'Xoá' }))
    await waitFor(() => expect(rpc.deleteMediaRule).toHaveBeenCalledWith(client, 'audio/ogg'))
  })

  it('announces the loading state (ST-A-CATALOGUE-LOADING)', () => {
    state.catalogue = { status: 'loading' }
    renderWithIntl(<CatalogueScreen tab="genders" onTabChange={onTabChange} />)
    expect(screen.getAllByRole('status').length).toBeGreaterThan(0)
  })
})
