import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { EditorChapterContent } from '../data/story-editor-rpc'

import { AdminChapterScreen } from './admin-chapter-screen'

const rpc = vi.hoisted(() => ({ getEditorChapter: vi.fn(), saveChapterContent: vi.fn(), setChapterStatus: vi.fn() }))
const client = vi.hoisted(() => ({}))
const toast = vi.hoisted(() => ({ add: vi.fn() }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => toast }))
vi.mock('../data/story-editor-rpc', () => rpc)
vi.mock('../data/story-deck-rpc', () => ({ setDeckMatchDisabled: vi.fn(), findDeckCards: vi.fn() }))
vi.mock('../hooks/use-parts-of-speech', () => ({ usePartsOfSpeech: () => [] }))
const leave = vi.hoisted(() => ({ useLeaveGuard: vi.fn(), stay: vi.fn(), leave: vi.fn() }))
vi.mock('@/shared/hooks/use-leave-guard', () => ({ useLeaveGuard: leave.useLeaveGuard }))
const sheet = vi.hoisted(() => ({ readImportRows: vi.fn(), writeWorkbook: vi.fn(), downloadFile: vi.fn() }))
vi.mock('@/infrastructure/spreadsheet/read-table-file', () => ({ readImportRows: sheet.readImportRows }))
vi.mock('@/infrastructure/spreadsheet/workbook', () => ({ writeWorkbook: sheet.writeWorkbook }))
vi.mock('@/shared/lib/download-file', () => ({ downloadFile: sheet.downloadFile }))
vi.mock('@/features/media', () => ({ publishMedia: vi.fn(), useMediaUrls: () => ({}), useSingleMediaUpload: () => ({ uploading: false, sent: 0, failure: null, upload: vi.fn(), cancel: vi.fn() }) }))

const content = (change: Partial<EditorChapterContent> = {}): EditorChapterContent => ({
  chapter: { id: 'c1', position: 3, title: 'Người ngồi bên cửa sổ', status: 'draft', firstPublishedAt: null, wordCount: 120, updatedAt: '2026-12-01T03:00:00Z', storyId: 's1' },
  isLearnable: true,
  blocks: [
    { id: 'b1', kind: 'text', text: '창밖으로 눈이 내리기 시작했다.', marks: [] },
    { id: 'b2', kind: 'divider' },
  ],
  translationLanguages: [{ id: 900, code: 'vi', name: 'Tiếng Việt' }],
  translationsOf: { b1: { 900: 'Tuyết bắt đầu rơi.' } },
  termsOf: {},
  deckMatchesOf: {},
  ...change,
})

beforeEach(() => {
  vi.resetAllMocks()
  leave.useLeaveGuard.mockReturnValue({ blocked: false, stay: leave.stay, leave: leave.leave })
})

const render = () => renderWithRouter(<AdminChapterScreen storyId="s1" chapterId="c1" />, '/admin/stories/s1/chapters/c1')

describe('AdminChapterScreen (SCR-A-STORY-CHAPTER)', () => {
  it('shows the blocks with their translation; Lưu waits for an edit, then sends the whole chapter (ST-A-STORY-CHAPTER-LOADED, -TRANSLATION, -SUBMITTING)', async () => {
    rpc.getEditorChapter.mockResolvedValue(content())
    rpc.saveChapterContent.mockResolvedValue({ blocks: 2, words: 4 })
    const { container } = await render()
    expect(await screen.findByRole('heading', { name: 'Người ngồi bên cửa sổ', level: 1 })).toBeInTheDocument()
    assertScreenContracts(container)
    expect(screen.getByText('Đã dịch 1/1 đoạn. Đoạn chưa dịch không chặn việc đăng.')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Nội dung khối 1' })).toHaveTextContent('창밖으로 눈이 내리기 시작했다.')
    const save = screen.getByRole('button', { name: 'Lưu' })
    expect(save).toBeDisabled()
    const translation = screen.getByLabelText('Bản dịch khối 1 (Tiếng Việt)')
    await userEvent.clear(translation)
    await userEvent.type(translation, 'Ngoài cửa sổ tuyết rơi.')
    expect(save).toBeEnabled()
    await userEvent.click(save)
    await waitFor(() => expect(rpc.saveChapterContent).toHaveBeenCalledWith(client, 'c1', expect.arrayContaining([expect.objectContaining({ id: 'b1', translations: { 900: 'Ngoài cửa sổ tuyết rơi.' } })])))
    expect(screen.queryByRole('combobox', { name: 'Ngôn ngữ dịch' })).not.toBeInTheDocument()
  })

  it('adds, moves and removes blocks; publishing is asked first (ACT-A-STORY-CHAPTER-*, ST-A-STORY-CONFIRM)', async () => {
    rpc.getEditorChapter.mockResolvedValue(content())
    rpc.setChapterStatus.mockResolvedValue(true)
    await render()
    await userEvent.click(await screen.findByRole('button', { name: 'Tiêu đề' }))
    expect(screen.getByRole('button', { name: 'Bỏ khối 3' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Chuyển khối 3 lên' }))
    await userEvent.click(screen.getByRole('button', { name: 'Bỏ khối 2' }))
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Bỏ khối 2?' })).getByRole('button', { name: 'Bỏ khối' }))
    expect(screen.queryByRole('button', { name: 'Bỏ khối 3' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Quản lý chương' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xuất bản chương' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Đổi trạng thái?' })
    expect(rpc.setChapterStatus).not.toHaveBeenCalled()
    await userEvent.click(within(confirm).getByRole('button', { name: 'Đồng ý' }))
    await waitFor(() => expect(rpc.setChapterStatus).toHaveBeenCalledWith(client, 'c1', 'published'))
  })

  it('says an empty chapter, and offers a retry when it cannot be read (ST-A-STORY-CHAPTER-EMPTY, -ERROR)', async () => {
    rpc.getEditorChapter.mockRejectedValueOnce(new Error('down')).mockResolvedValue(content({ blocks: [] }))
    await render()
    await userEvent.click(await screen.findByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByRole('textbox', { name: 'Nội dung chương' })).toHaveValue('')
    await userEvent.click(screen.getByRole('button', { name: 'Theo khối' }))
    expect(await screen.findByText('Chương chưa có nội dung. Thêm một khối bên dưới.')).toBeInTheDocument()
  })

  describe('whole-text mode (STY-90..STY-96)', () => {
    it('splits a pasted chapter into blocks and saves them (ST-A-STORY-CHAPTER-WHOLE-TEXT, AC-ST12)', async () => {
      rpc.getEditorChapter.mockResolvedValue(content({ blocks: [], translationsOf: {} }))
      rpc.saveChapterContent.mockResolvedValue({ blocks: 4, words: 6 })
      await render()
      const field = await screen.findByRole('textbox', { name: 'Nội dung chương' })
      expect(screen.queryByText(/Bản dịch khối/)).not.toBeInTheDocument()
      await userEvent.click(field)
      await userEvent.paste('# Mở đầu\n\nNgày **xưa**.\n\n---\n\n> Câu nói')
      await userEvent.click(screen.getByRole('button', { name: 'Lưu' }))
      await waitFor(() => expect(rpc.saveChapterContent).toHaveBeenCalledTimes(1))
      const sent = rpc.saveChapterContent.mock.calls[0]![2] as { kind: string; markup?: string }[]
      expect(sent.map((block) => [block.kind, block.kind === 'divider' ? null : block.markup])).toEqual([['heading', 'Mở đầu'], ['text', 'Ngày **xưa**.'], ['divider', null], ['quote', 'Câu nói']])
      expect(screen.getByRole('textbox', { name: 'Nội dung chương' })).toBeInTheDocument()
    })

    it('changes nothing on a round trip without edits (ACT-A-STORY-CHAPTER-MODE, AC-ST13)', async () => {
      rpc.getEditorChapter.mockResolvedValue(content())
      await render()
      await userEvent.click(await screen.findByRole('button', { name: 'Viết liền' }))
      expect(screen.getByRole('textbox', { name: 'Nội dung chương' })).toHaveValue('창밖으로 눈이 내리기 시작했다.\n\n---')
      expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled()
      await userEvent.click(screen.getByRole('button', { name: 'Theo khối' }))
      expect(screen.getByLabelText('Bản dịch khối 1 (Tiếng Việt)')).toHaveValue('Tuyết bắt đầu rơi.')
      expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled()
    })

    it('asks before dropping a block that holds a translation; cancel keeps the text (SCR-A-STORY-CHAPTER-SPLIT-CONFIRM, AC-ST15)', async () => {
      rpc.getEditorChapter.mockResolvedValue(content())
      await render()
      await userEvent.click(await screen.findByRole('button', { name: 'Viết liền' }))
      const field = screen.getByRole('textbox', { name: 'Nội dung chương' })
      await userEvent.clear(field)
      await userEvent.type(field, '---')
      await userEvent.click(screen.getByRole('button', { name: 'Theo khối' }))
      const confirm = await screen.findByRole('alertdialog', { name: 'Áp dụng thay đổi?' })
      assertScreenContracts(confirm)
      expect(confirm).toHaveTextContent('Giữ 1 khối, sửa 0, thêm 0, bỏ 1.')
      await userEvent.click(within(confirm).getByRole('button', { name: 'Sửa tiếp' }))
      expect(screen.getByRole('textbox', { name: 'Nội dung chương' })).toHaveValue('---')
      await userEvent.click(screen.getByRole('button', { name: 'Theo khối' }))
      await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Áp dụng thay đổi?' })).getByRole('button', { name: 'Áp dụng' }))
      expect(screen.queryByLabelText('Bản dịch khối 1 (Tiếng Việt)')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Lưu' })).toBeEnabled()
    })

    it('lists errors by line and keeps Save and the switch off (ST-A-STORY-CHAPTER-WHOLE-TEXT-ERRORS)', async () => {
      rpc.getEditorChapter.mockResolvedValue(content({ blocks: [], translationsOf: {} }))
      await render()
      const field = await screen.findByRole('textbox', { name: 'Nội dung chương' })
      await userEvent.click(field)
      await userEvent.paste('Một.\n\n[[ảnh 4]]')
      expect(await screen.findByText('Dòng 3: không có ảnh số này trong chương.')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Theo khối' })).toBeDisabled()
    })
  })

  it('marks a word of a block through its dialog (SCR-A-STORY-TERM)', async () => {
    rpc.getEditorChapter.mockResolvedValue(content())
    await render()
    await userEvent.click(await screen.findByRole('button', { name: 'Đánh dấu từ' }))
    const dialog = await screen.findByRole('dialog', { name: 'Đánh dấu từ' })
    assertScreenContracts(dialog)
    await userEvent.type(within(dialog).getByLabelText('Từ trong đoạn'), '눈이')
    await userEvent.type(within(dialog).getByLabelText('Nghĩa (Tiếng Việt)'), 'tuyết')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    expect(await screen.findByRole('list', { name: 'Từ đánh dấu của khối 1' })).toHaveTextContent('눈이 · tuyết')
    expect(screen.getAllByRole('button', { name: 'Lưu' })[0]).toBeEnabled()
  })

  it('edits one translation language at a time and keeps what was typed in the other (ACT-A-STORY-CHAPTER-LANGUAGE, STY-81)', async () => {
    rpc.getEditorChapter.mockResolvedValue(content({ translationLanguages: [{ id: 900, code: 'vi', name: 'Tiếng Việt' }, { id: 901, code: 'en', name: 'English' }] }))
    rpc.saveChapterContent.mockResolvedValue({ blocks: 2, words: 4 })
    await render()
    expect(await screen.findByLabelText('Bản dịch khối 1 (Tiếng Việt)')).toHaveValue('Tuyết bắt đầu rơi.')
    expect(screen.getByText('Đã dịch 1/1 đoạn. Đoạn chưa dịch không chặn việc đăng.')).toBeInTheDocument()
    const pick = async (name: string) => {
      await userEvent.click(screen.getByRole('combobox', { name: 'Ngôn ngữ dịch' }))
      await userEvent.click(await screen.findByRole('option', { name }))
    }
    await pick('Tiếng Anh')
    expect(screen.getByText('Đã dịch 0/1 đoạn. Đoạn chưa dịch không chặn việc đăng.')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Bản dịch khối 1 (Tiếng Anh)'), 'Snow began to fall.')
    await pick('Tiếng Việt')
    expect(screen.getByLabelText('Bản dịch khối 1 (Tiếng Việt)')).toHaveValue('Tuyết bắt đầu rơi.')
    await pick('Tiếng Anh')
    expect(screen.getByLabelText('Bản dịch khối 1 (Tiếng Anh)')).toHaveValue('Snow began to fall.')
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(rpc.saveChapterContent).toHaveBeenCalledWith(client, 'c1', expect.arrayContaining([expect.objectContaining({ id: 'b1', translations: { 900: 'Tuyết bắt đầu rơi.', 901: 'Snow began to fall.' } })])))
  })

  it('guards leaving with unsaved edits and asks first (SCR-A-STORY-CHAPTER-UNSAVED, STY-83)', async () => {
    rpc.getEditorChapter.mockResolvedValue(content())
    await render()
    await screen.findByRole('heading', { name: 'Người ngồi bên cửa sổ', level: 1 })
    const isDirty = () => {
      const check = leave.useLeaveGuard.mock.lastCall?.[0] as (() => boolean) | undefined
      if (check === undefined) throw new Error('useLeaveGuard was not called')
      return check()
    }
    expect(isDirty()).toBe(false)
    await userEvent.type(screen.getByLabelText('Bản dịch khối 1 (Tiếng Việt)'), '!')
    expect(isDirty()).toBe(true)
    leave.useLeaveGuard.mockReturnValue({ blocked: true, stay: leave.stay, leave: leave.leave })
    await userEvent.type(screen.getByLabelText('Bản dịch khối 1 (Tiếng Việt)'), '!')
    const dialog = await screen.findByRole('alertdialog', { name: 'Rời trang khi chưa lưu?' })
    assertScreenContracts(dialog)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ở lại' }))
    expect(leave.stay).toHaveBeenCalledOnce()
    expect(leave.leave).not.toHaveBeenCalled()
  })

  describe('chapter spreadsheet (SCR-A-STORY-CHAPTER-IMPORT, STY-84..STY-89)', () => {
    const file = new File(['x'], 'chapter.xlsx')
    const importFile = async () => {
      await userEvent.click(await screen.findByRole('button', { name: 'Nhập bảng tính' }))
      const dialog = await screen.findByRole('dialog', { name: 'Nhập chương từ bảng tính' })
      assertScreenContracts(dialog)
      await userEvent.upload(within(dialog).getByLabelText('Chọn file bảng tính'), file)
      return dialog
    }

    it('exports what the editor holds (ACT-A-STORY-CHAPTER-EXPORT)', async () => {
      rpc.getEditorChapter.mockResolvedValue(content())
      sheet.writeWorkbook.mockResolvedValue(new ArrayBuffer(1))
      await render()
      await userEvent.click(await screen.findByRole('button', { name: 'Xuất bảng tính' }))
      await waitFor(() => expect(sheet.downloadFile).toHaveBeenCalledWith(expect.any(ArrayBuffer), 'Người ngồi bên cửa sổ.xlsx', expect.stringContaining('spreadsheetml')))
      expect(sheet.writeWorkbook).toHaveBeenCalledWith([['id', 'kind', 'text', 'vi'], ['b1', 'text', '창밖으로 눈이 내리기 시작했다.', 'Tuyết bắt đầu rơi.'], ['b2', 'divider', '', '']], expect.any(String))
    })

    it('says when the spreadsheet cannot be made (ST-A-STORY-CHAPTER-EXPORT-FAILED)', async () => {
      rpc.getEditorChapter.mockResolvedValue(content())
      sheet.writeWorkbook.mockRejectedValue(new Error('no xlsx'))
      await render()
      await userEvent.click(await screen.findByRole('button', { name: 'Xuất bảng tính' }))
      await waitFor(() => expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Không tạo được file bảng tính. Thử lại.', type: 'error' })))
      expect(sheet.downloadFile).not.toHaveBeenCalled()
    })

    it('summarises a good file and loads it into the editor on request (ST-A-STORY-CHAPTER-IMPORT-SUMMARY, ACT-A-STORY-CHAPTER-IMPORT-APPLY)', async () => {
      rpc.getEditorChapter.mockResolvedValue(content())
      sheet.readImportRows.mockResolvedValue([['id', 'kind', 'text', 'vi', 'note'], ['b1', '', '창밖으로 눈이 내리기 시작했다.', 'Tuyết rơi.', 'x'], ['', 'quote', '"추워요."', '"Lạnh quá."', ''], ['b2', 'divider', '', '', '']])
      await render()
      const dialog = await importFile()
      expect(await within(dialog).findByText('Giữ 2 khối, thêm 1, bỏ 0.')).toBeInTheDocument()
      expect(within(dialog).getByText('Bỏ qua cột: note.')).toBeInTheDocument()
      await userEvent.click(within(dialog).getByRole('button', { name: 'Nạp vào trình soạn' }))
      expect(screen.queryByRole('dialog', { name: 'Nhập chương từ bảng tính' })).not.toBeInTheDocument()
      expect(screen.getByLabelText('Bản dịch khối 2 (Tiếng Việt)')).toHaveValue('"Lạnh quá."')
      expect(screen.getByRole('button', { name: 'Lưu' })).toBeEnabled()
    })

    it('lists the errors by row and leaves the editor alone (ST-A-STORY-CHAPTER-IMPORT-ERRORS)', async () => {
      rpc.getEditorChapter.mockResolvedValue(content())
      sheet.readImportRows.mockResolvedValue([['text', 'kind'], ['ok', ''], ['x', 'poem']])
      await render()
      const dialog = await importFile()
      expect(await within(dialog).findByText(/Dòng 3/)).toBeInTheDocument()
      expect(within(dialog).queryByRole('button', { name: 'Nạp vào trình soạn' })).not.toBeInTheDocument()
      await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }))
      expect(screen.getByRole('button', { name: 'Bỏ khối 2' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Bỏ khối 3' })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled()
    })

    it('says when the file cannot be read', async () => {
      rpc.getEditorChapter.mockResolvedValue(content())
      sheet.readImportRows.mockRejectedValue(new Error('broken'))
      await render()
      const dialog = await importFile()
      expect(await within(dialog).findByText('Không đọc được file. Dùng file CSV, XLSX hoặc XLS.')).toBeInTheDocument()
      expect(within(dialog).queryByRole('button', { name: 'Nạp vào trình soạn' })).not.toBeInTheDocument()
    })
  })
})

