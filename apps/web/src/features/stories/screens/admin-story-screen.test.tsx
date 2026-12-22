import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { EditorStory } from '../data/story-editor-rpc'

import { AdminStoryScreen } from './admin-story-screen'

const rpc = vi.hoisted(() => ({ getEditorStory: vi.fn(), saveStory: vi.fn(), setStoryStatus: vi.fn(), deleteStory: vi.fn(), saveChapter: vi.fn(), moveChapter: vi.fn(), setChapterStatus: vi.fn(), deleteChapter: vi.fn(), getEditorChapter: vi.fn(), setStoryIllustration: vi.fn(), publishDraftChapters: vi.fn() }))
const content = vi.hoisted(() => ({ listLanguages: vi.fn(), listTags: vi.fn() }))
const media = vi.hoisted(() => ({ upload: vi.fn() }))
const client = vi.hoisted(() => ({}))
const toast = vi.hoisted(() => ({ add: vi.fn() }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => toast }))
vi.mock('../data/story-editor-rpc', () => rpc)
vi.mock('../data/story-deck-rpc', () => ({ setStoryDecks: vi.fn() }))
vi.mock('@/features/content', async (original) => ({ ...(await original<typeof import('@/features/content')>()), listLanguages: content.listLanguages, listTags: content.listTags }))
vi.mock('@/features/media', () => ({ publishMedia: vi.fn(), useMediaUrls: () => ({}), useSingleMediaUpload: () => ({ uploading: false, sent: 0, failure: null, upload: media.upload, cancel: vi.fn() }) }))

const chapter = (position: number, change = {}) => ({ id: `c${position}`, position, title: `Chương ${position}`, status: 'published' as const, firstPublishedAt: '2026-11-20T03:00:00Z', wordCount: 400, updatedAt: '2026-12-01T03:00:00Z', ...change })
const story = (change: Partial<EditorStory> = {}): EditorStory => ({
  draft: { id: 's1', title: 'Vé tàu', description: '', coverAssetId: null, textLanguageId: 3, translationLanguageIds: [], levelTagId: null, isLearnable: false, isCompleted: false, tagIds: [] },
  illustrationKey: null,
  status: 'draft',
  firstPublishedAt: null,
  chapters: [chapter(1), chapter(2, { status: 'draft', firstPublishedAt: null })],
  decks: { linked: [], options: [] },
  ...change,
})

beforeEach(() => {
  vi.resetAllMocks()
  content.listLanguages.mockResolvedValue([{ id: 3, name: 'Korean' }, { id: 7, name: 'Tiếng Việt' }, { id: 2, name: 'English' }, { id: 4, name: 'Français' }, { id: 5, name: 'Deutsch' }])
  content.listTags.mockResolvedValue([])
})

const render = (onDeleted = vi.fn()) => renderWithRouter(<AdminStoryScreen storyId="s1" onDeleted={onDeleted} />, '/admin/stories/s1')

describe('AdminStoryScreen (SCR-A-STORY)', () => {
  it('shows the story and its chapters, with no condition before publishing (ST-A-STORY-LOADED, -DECKS-NOT-LEARNABLE)', async () => {
    const draftChapter = { status: 'draft' as const, firstPublishedAt: null }
    rpc.getEditorStory.mockResolvedValue({ ...story(), chapters: [chapter(1, draftChapter), chapter(2, draftChapter)] })
    const { container } = await render()
    expect(await screen.findByRole('heading', { name: 'Vé tàu', level: 1 })).toBeInTheDocument()
    assertScreenContracts(container)
    expect(screen.queryByText(/Để xuất bản truyện/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Chương 2/ })).toHaveAttribute('href', '/admin/stories/s1/chapters/c2')
    expect(screen.getByText('Bật "Truyện học được" ở phần thông tin để gắn bộ thẻ.')).toBeInTheDocument()
  })

  it('saves the details; an empty title is said on its field first (ACT-A-STORY-SAVE)', async () => {
    rpc.getEditorStory.mockResolvedValue(story())
    rpc.saveStory.mockResolvedValue('s1')
    await render()
    const title = await screen.findByLabelText('Tên truyện')
    await userEvent.clear(title)
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thông tin' }))
    expect(title).toHaveAttribute('aria-invalid', 'true')
    expect(rpc.saveStory).not.toHaveBeenCalled()
    await userEvent.type(title, 'Vé tàu đêm')
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thông tin' }))
    await waitFor(() => expect(rpc.saveStory).toHaveBeenCalledWith(client, expect.objectContaining({ id: 's1', title: 'Vé tàu đêm' })))
  })

  it('saves the picture with the details only when it changed (ACT-A-STORY-PICTURE, ST-A-STORY-PICTURE-OPEN)', async () => {
    rpc.getEditorStory.mockResolvedValue(story({ illustrationKey: 4 }))
    rpc.saveStory.mockResolvedValue('s1')
    await render()
    await userEvent.click(await screen.findByRole('button', { name: 'Lưu thông tin' }))
    await waitFor(() => expect(rpc.saveStory).toHaveBeenCalledTimes(1))
    expect(rpc.setStoryIllustration).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: /Hình minh hoạ/ }))
    await userEvent.click(screen.getByRole('radio', { name: 'Xe buýt' }))
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thông tin' }))
    await waitFor(() => expect(rpc.setStoryIllustration).toHaveBeenCalledWith(client, 's1', 30))
  })

  it('adds a chapter through its title dialog (SCR-A-STORY-CHAPTER-TITLE, ST-A-STORY-CHAPTER-TITLE-VALIDATION)', async () => {
    rpc.getEditorStory.mockResolvedValue(story())
    rpc.saveChapter.mockResolvedValue('c3')
    await render()
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm chương' }))
    const dialog = screen.getByRole('dialog', { name: 'Chương mới' })
    assertScreenContracts(dialog)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm chương' }))
    expect(within(dialog).getByLabelText('Tên chương')).toHaveAttribute('aria-invalid', 'true')
    await userEvent.type(within(dialog).getByLabelText('Tên chương'), 'Biển mùa đông')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm chương' }))
    await waitFor(() => expect(rpc.saveChapter).toHaveBeenCalledWith(client, 's1', null, 'Biển mùa đông'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('publishes a chapter and deletes the story only after asking (ST-A-STORY-CONFIRM)', async () => {
    rpc.getEditorStory.mockResolvedValue(story())
    rpc.getEditorChapter.mockResolvedValue({ blocks: [] })
    rpc.setChapterStatus.mockResolvedValue(true)
    rpc.deleteStory.mockResolvedValue(undefined)
    const onDeleted = vi.fn()
    await render(onDeleted)
    await userEvent.click(await screen.findByRole('button', { name: 'Quản lý "Chương 2"' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xuất bản chương' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Đổi trạng thái?' })
    await userEvent.click(within(confirm).getByRole('button', { name: 'Đồng ý' }))
    await waitFor(() => expect(rpc.setChapterStatus).toHaveBeenCalledWith(client, 'c2', 'published'))
    await userEvent.click(screen.getByRole('button', { name: 'Quản lý truyện' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xoá truyện' }))
    const remove = await screen.findByRole('alertdialog', { name: 'Xoá truyện này?' })
    expect(rpc.deleteStory).not.toHaveBeenCalled()
    await userEvent.click(within(remove).getByRole('button', { name: 'Xoá truyện' }))
    await waitFor(() => expect(onDeleted).toHaveBeenCalled())
  })

  it('publishing the story asks whether to publish its draft chapters too, ticked by default (ST-A-STORY-PUBLISH-WITH-CHAPTERS)', async () => {
    rpc.getEditorStory.mockResolvedValue(story({ chapters: [chapter(1), chapter(2, { status: 'draft', firstPublishedAt: null }), chapter(3, { status: 'draft', firstPublishedAt: null })] }))
    rpc.setStoryStatus.mockResolvedValue(undefined)
    rpc.publishDraftChapters.mockResolvedValue({ published: 2, skipped: 0 })
    await render()
    await userEvent.click(await screen.findByRole('button', { name: 'Quản lý truyện' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xuất bản' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Đổi trạng thái?' })
    const withChapters = within(confirm).getByRole('checkbox', { name: 'Xuất bản luôn mọi chương nháp (2 chương)' })
    expect(withChapters).toBeChecked()
    await userEvent.click(within(confirm).getByRole('button', { name: 'Đồng ý' }))
    await waitFor(() => expect(rpc.publishDraftChapters).toHaveBeenCalledWith(client, 's1'))
    expect(rpc.setStoryStatus.mock.invocationCallOrder[0]).toBeLessThan(rpc.publishDraftChapters.mock.invocationCallOrder[0] ?? 0)
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã xuất bản truyện và 2 chương.' }))
  })

  it('publishes only the story when the box is cleared', async () => {
    rpc.getEditorStory.mockResolvedValue(story())
    rpc.setStoryStatus.mockResolvedValue(undefined)
    await render()
    await userEvent.click(await screen.findByRole('button', { name: 'Quản lý truyện' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xuất bản' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Đổi trạng thái?' })
    await userEvent.click(within(confirm).getByRole('checkbox', { name: 'Xuất bản luôn mọi chương nháp (1 chương)' }))
    await userEvent.click(within(confirm).getByRole('button', { name: 'Đồng ý' }))
    await waitFor(() => expect(rpc.setStoryStatus).toHaveBeenCalledWith(client, 's1', 'published'))
    expect(rpc.publishDraftChapters).not.toHaveBeenCalled()
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: 'Đã xuất bản truyện.' }))
  })

  it('offers a retry when the story cannot be read (ST-A-STORY-ERROR)', async () => {
    rpc.getEditorStory.mockRejectedValueOnce(new Error('down')).mockResolvedValue(story())
    await render()
    await userEvent.click(await screen.findByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByRole('heading', { name: 'Vé tàu', level: 1 })).toBeInTheDocument()
  })

  describe('translation languages (STY-70..STY-72)', () => {
    const languageStory = (ids: number[], isLearnable = true) => story({ draft: { ...story().draft, isLearnable, translationLanguageIds: ids } })
    const list = () => screen.getByRole('list', { name: 'Ngôn ngữ bản dịch' })
    const add = async (name: string) => {
      await userEvent.click(screen.getByRole('combobox', { name: 'Thêm ngôn ngữ dịch' }))
      await userEvent.click(await screen.findByRole('option', { name }))
    }

    it('adds a language after the main one (ACT-A-STORY-LANGUAGE-ADD)', async () => {
      rpc.getEditorStory.mockResolvedValue(languageStory([7]))
      await render()
      await screen.findByRole('heading', { name: 'Vé tàu', level: 1 })
      await add('English')
      const rows = within(list()).getAllByRole('listitem')
      expect(rows.map((row) => row.textContent)).toEqual([expect.stringContaining('Tiếng Việt'), expect.stringContaining('English')])
      expect(within(rows[0] as HTMLElement).getByText('Chính')).toBeInTheDocument()
      expect(within(rows[1] as HTMLElement).queryByText('Chính')).not.toBeInTheDocument()
    })

    it('asks before removing a saved language, and only then saves (SCR-A-STORY-REMOVE-LANGUAGE)', async () => {
      rpc.getEditorStory.mockResolvedValue(languageStory([7, 2]))
      rpc.saveStory.mockResolvedValue('s1')
      await render()
      await userEvent.click(await screen.findByRole('button', { name: 'Bỏ English' }))
      await userEvent.click(screen.getByRole('button', { name: 'Lưu thông tin' }))
      const confirm = await screen.findByRole('alertdialog', { name: 'Bỏ ngôn ngữ dịch?' })
      expect(within(confirm).getByText(/English/)).toBeInTheDocument()
      await userEvent.click(within(confirm).getByRole('button', { name: 'Huỷ' }))
      expect(rpc.saveStory).not.toHaveBeenCalled()
      await userEvent.click(screen.getByRole('button', { name: 'Lưu thông tin' }))
      await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Bỏ ngôn ngữ dịch?' })).getByRole('button', { name: 'Bỏ ngôn ngữ' }))
      await waitFor(() => expect(rpc.saveStory).toHaveBeenCalledWith(client, expect.objectContaining({ translationLanguageIds: [7] })))
    })

    it('saves without asking when the removed language was never saved', async () => {
      rpc.getEditorStory.mockResolvedValue(languageStory([7]))
      rpc.saveStory.mockResolvedValue('s1')
      await render()
      await screen.findByRole('heading', { name: 'Vé tàu', level: 1 })
      await add('English')
      await userEvent.click(screen.getByRole('button', { name: 'Bỏ English' }))
      await userEvent.click(screen.getByRole('button', { name: 'Lưu thông tin' }))
      await waitFor(() => expect(rpc.saveStory).toHaveBeenCalledWith(client, expect.objectContaining({ translationLanguageIds: [7] })))
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    })

    it('hides the add field at the limit of three', async () => {
      rpc.getEditorStory.mockResolvedValue(languageStory([7, 2, 4]))
      await render()
      await screen.findByRole('heading', { name: 'Vé tàu', level: 1 })
      expect(screen.queryByRole('combobox', { name: 'Thêm ngôn ngữ dịch' })).not.toBeInTheDocument()
    })

    it('says a learnable story needs a language instead of sending (ST-A-STORY-TRANSLATION-REQUIRED)', async () => {
      rpc.getEditorStory.mockResolvedValue(languageStory([], false))
      await render()
      await userEvent.click(await screen.findByRole('switch', { name: /Truyện học được/ }))
      await userEvent.click(screen.getByRole('button', { name: 'Lưu thông tin' }))
      expect(await screen.findByText('Truyện học được cần ít nhất một ngôn ngữ dịch.')).toBeInTheDocument()
      expect(rpc.saveStory).not.toHaveBeenCalled()
    })
  })
})

