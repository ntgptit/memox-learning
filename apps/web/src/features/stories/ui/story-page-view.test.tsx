import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import type { StoryPageModel } from '../screens/story-page-model'

import { AddWordsDialog } from './add-words-dialog'
import { StoryPageView, type StoryPageViewProps } from './story-page-view'

const word = (key: string) => ({ key, front: key, meaning: `nghĩa ${key}`, transcription: null, sentence: '' })

function model(overrides: Partial<StoryPageModel> = {}): StoryPageModel {
  return {
    id: 's1',
    title: '강릉행 기차표',
    titleLang: 'ko',
    illustrationKey: null,
    description: 'Jimin theo bà đi tàu.',
    level: 'Sơ cấp 2',
    genres: ['Đời thường'],
    parallel: true,
    glossary: true,
    image: undefined,
    chapterCount: 2,
    readCount: 1,
    progressPercent: 50,
    isCompleted: false,
    inLibrary: true,
    likeCount: 214,
    wordPair: { firstLanguageId: 3, secondLanguageId: 2 },
    resume: { kind: 'continue', chapterId: 'c2', number: 2 },
    chapters: [
      { id: 'c1', number: 1, title: '봄방학', state: 'read', wordCount: 210, readingMinutes: 1 },
      { id: 'c2', number: 2, title: '기차 안에서', state: 'current', wordCount: 380, readingMinutes: 2 },
    ],
    ...overrides,
  }
}

function props(overrides: Partial<StoryPageViewProps> = {}): StoryPageViewProps {
  return {
    status: 'ready',
    model: model(),
    offline: false,
    libraryBusy: false,
    onToggleLibrary: vi.fn(),
    onResetChapter: vi.fn(),
    onRetry: vi.fn(),
    words: { status: 'ready', words: [word('기차'), word('창밖')], picked: new Set(), shown: 20, onToggle: vi.fn(), onPickAll: vi.fn(), onPickNone: vi.fn(), onMore: vi.fn(), onAdd: vi.fn() },
    ...overrides,
  }
}

describe('StoryPageView (S32, SCR-C-STORY)', () => {
  it('shows skeletons while reading (ST-C-STORY-LOADING)', async () => {
    const { container } = await renderWithRouter(<StoryPageView {...props({ status: 'loading', model: null })} />)
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true')
    assertScreenContracts(container)
  })

  it('says the story is gone (ST-C-STORY-NOT-FOUND)', async () => {
    await renderWithRouter(<StoryPageView {...props({ status: 'notFound', model: null })} />)
    expect(screen.getByRole('heading', { name: 'Không tìm thấy truyện' })).toBeInTheDocument()
  })

  it('tries again after a failed read (ST-C-STORY-ERROR)', async () => {
    const onRetry = vi.fn()
    await renderWithRouter(<StoryPageView {...props({ status: 'error', model: null, onRetry })} />)
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalled()
  })

  it('continues the chapter being read and lists the chapters with their marks (ST-C-STORY-LOADED, ACT-C-STORY-READ, ACT-C-STORY-CHAPTER)', async () => {
    const { container } = await renderWithRouter(<StoryPageView {...props()} />)
    expect(screen.getByRole('heading', { level: 1, name: '강릉행 기차표' })).toHaveAttribute('lang', 'ko')
    expect(screen.getByRole('link', { name: 'Đọc tiếp chương 2' })).toHaveAttribute('href', '/stories/s1/chapters/c2')
    const chapters = within(screen.getByRole('list', { name: 'Các chương' })).getAllByRole('link')
    expect(chapters[0]).toHaveAccessibleName('Chương 1: 봄방학')
    expect(chapters[0]).toHaveAccessibleDescription('Đã đọc')
    expect(chapters[1]).toHaveAttribute('href', '/stories/s1/chapters/c2')
    expect(screen.getByText('봄방학')).toHaveAttribute('lang', 'ko')
    assertScreenContracts(container)
  })

  it('gives the facts the full width of the block, above the cover and title row, so they do not stack beside the cover on phones', async () => {
    const { container } = await renderWithRouter(<StoryPageView {...props()} />)
    const facts = screen.getByRole('list', { name: 'Thông tin truyện' })
    const title = screen.getByRole('heading', { level: 1, name: '강릉행 기차표' })
    const row = container.querySelector('[data-part="band/shero/row"]')
    expect(row).not.toBeNull()
    expect(row).toContainElement(title)
    expect(row).not.toContainElement(facts)
    expect(facts.compareDocumentPosition(row as Element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(facts).getAllByRole('listitem')).toHaveLength(4)
  })

  it('resets one chapter after asking, and only offers it where there is progress (ACT-C-STORY-CHAPTER-RESET, AC-ST27)', async () => {
    const onResetChapter = vi.fn()
    const chapters = [...model().chapters, { id: 'c3', number: 3, title: '바다', state: 'unread' as const, wordCount: 100, readingMinutes: 1 }]
    const { container } = await renderWithRouter(<StoryPageView {...props({ model: model({ chapters }), onResetChapter })} />)
    expect(screen.getAllByRole('button', { name: /Đặt lại tiến độ/ })).toHaveLength(2)
    await userEvent.click(screen.getByRole('button', { name: 'Đặt lại tiến độ chương 1' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Huỷ' }))
    expect(onResetChapter).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Đặt lại tiến độ chương 1' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Đặt lại' }))
    expect(onResetChapter).toHaveBeenCalledExactlyOnceWith('c1')
    assertScreenContracts(container)
  })

  it('keeps the reset beside the mark of its chapter, never inside the link or at the row end (ACT-C-STORY-CHAPTER-RESET)', async () => {
    await renderWithRouter(<StoryPageView {...props()} />)
    const row = within(screen.getByRole('list', { name: 'Các chương' })).getAllByRole('listitem')[0] as HTMLElement
    const reset = within(row).getByRole('button', { name: 'Đặt lại tiến độ chương 1' })
    expect(reset.closest('a')).toBeNull()
    expect(reset.previousElementSibling).toHaveTextContent('Đã đọc')
    expect(row.firstElementChild?.lastElementChild?.tagName).toBe('svg')
  })

  it('shows the like count, hidden at zero (ST-C-STORY-LIKES)', async () => {
    const { unmount } = await renderWithRouter(<StoryPageView {...props()} />)
    expect(screen.getByText('214 lượt yêu thích')).toBeInTheDocument()
    unmount()
    await renderWithRouter(<StoryPageView {...props({ model: model({ likeCount: 0 }) })} />)
    expect(screen.queryByText(/lượt yêu thích/)).toBeNull()
  })

  it('adds the story to the library or removes it (ACT-C-STORY-LIBRARY)', async () => {
    const onToggleLibrary = vi.fn()
    await renderWithRouter(<StoryPageView {...props({ onToggleLibrary, model: model({ inLibrary: false }) })} />)
    const button = screen.getByRole('button', { name: 'Thêm vào thư viện' })
    expect(button).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(button)
    expect(onToggleLibrary).toHaveBeenCalled()
  })

  it('says the story is read to the end, or waits for more (ST-C-STORY-FINISHED)', async () => {
    await renderWithRouter(<StoryPageView {...props({ model: model({ resume: { kind: 'finished', waitingForMore: true } }) })} />)
    expect(screen.getByText('Bạn đã đọc hết các chương hiện có. Chờ chương mới nhé.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Đọc tiếp/ })).toBeNull()
  })

  it('says a story without chapters has none yet (ST-C-STORY-NO-CHAPTERS)', async () => {
    await renderWithRouter(<StoryPageView {...props({ model: model({ chapters: [], resume: { kind: 'empty' } }) })} />)
    expect(screen.getByText('Truyện chưa có chương nào')).toBeInTheDocument()
  })

  it('warns offline that a story not in the library cannot be read (ST-C-STORY-OFFLINE)', async () => {
    await renderWithRouter(<StoryPageView {...props({ offline: true, model: model({ inLibrary: false }) })} />)
    expect(screen.getByText('Cần kết nối mạng để đọc')).toBeInTheDocument()
  })

  it('picks words and adds them (ST-C-STORY-WORDS, ACT-C-STORY-WORDS-ADD)', async () => {
    const onToggle = vi.fn()
    const onAdd = vi.fn()
    const base = props().words
    await renderWithRouter(<StoryPageView {...props({ words: { ...base, picked: new Set(['기차']), onToggle, onAdd } })} />)
    await userEvent.click(screen.getByRole('tab', { name: 'Từ vựng, 2' }))
    await userEvent.click(screen.getByRole('checkbox', { name: /창밖/ }))
    expect(onToggle).toHaveBeenCalledWith('창밖')
    await userEvent.click(screen.getByRole('button', { name: 'Thêm 1 từ vào bộ thẻ' }))
    expect(onAdd).toHaveBeenCalled()
  })

  it('asks to add the story to the library before its words show (ST-C-STORY-WORDS-NOT-IN-LIBRARY)', async () => {
    await renderWithRouter(<StoryPageView {...props({ words: { ...props().words, status: 'notInLibrary', words: [] } })} />)
    await userEvent.click(screen.getByRole('tab', { name: 'Từ vựng' }))
    expect(screen.getByText(/Thêm truyện vào thư viện để xem/)).toBeInTheDocument()
  })

  it('has no words tab for a story that is not learnable', async () => {
    await renderWithRouter(<StoryPageView {...props({ model: model({ glossary: false, parallel: false }) })} />)
    expect(screen.queryByRole('tab', { name: /Từ vựng/ })).toBeNull()
  })

  it('shows chapter reading progress in the hero and per-chapter reading estimates (M35)', async () => {
    await renderWithRouter(<StoryPageView {...props()} />)
    expect(screen.getByRole('progressbar', { name: 'Đã đọc 1/2 chương' })).toBeInTheDocument()
    expect(screen.getByText('1 phút đọc · 210 từ')).toBeInTheDocument()
    expect(screen.getByText('2 phút đọc · 380 từ')).toBeInTheDocument()
  })

  it('filters story words live and resets from the empty filtered state (M35)', async () => {
    await renderWithRouter(<StoryPageView {...props()} />)
    await userEvent.click(screen.getByRole('tab', { name: 'Từ vựng, 2' }))
    const search = screen.getByRole('searchbox', { name: 'Tìm trong từ vựng' })
    await userEvent.type(search, '창밖')
    expect(screen.queryByRole('checkbox', { name: /기차/ })).toBeNull()
    expect(screen.getByRole('checkbox', { name: /창밖/ })).toBeInTheDocument()
    await userEvent.clear(search)
    await userEvent.type(search, 'zzz')
    expect(screen.getByText('Không thấy từ nào khớp từ khóa.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Hiện tất cả từ' }))
    expect(screen.getByRole('checkbox', { name: /기차/ })).toBeInTheDocument()
  })
})

describe('AddWordsDialog (SCR-C-STORY-ADD-WORDS)', () => {
  const base = { deckId: '', defaultDeckName: 'Từ truyện: 강릉행 기차표', busy: false, onDeckChange: vi.fn(), onClose: vi.fn(), onSubmit: vi.fn() }

  it('waits for the decks before adding (ST-C-STORY-ADD-WORDS-DECKS-LOADING)', () => {
    renderWithIntl(<AddWordsDialog {...base} words={[word('창밖')]} decks={null} />)
    expect(screen.getByRole('dialog', { name: 'Thêm “창밖” vào bộ thẻ' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Thêm' })).toBeDisabled()
  })

  it('offers the story deck first and adds (ST-C-STORY-ADD-WORDS-READY, ACT-C-STORY-ADD-WORDS-SUBMIT)', async () => {
    const onSubmit = vi.fn()
    renderWithIntl(<AddWordsDialog {...base} onSubmit={onSubmit} words={[word('창밖'), word('기차')]} decks={[{ id: 'd1', name: 'Du lịch' }]} />)
    expect(screen.getByRole('dialog', { name: 'Thêm 2 từ vào bộ thẻ' })).toBeInTheDocument()
    expect(screen.getByRole('combobox')).toHaveTextContent('Từ truyện: 강릉행 기차표')
    await userEvent.click(screen.getByRole('button', { name: 'Thêm' }))
    expect(onSubmit).toHaveBeenCalled()
  })
})
