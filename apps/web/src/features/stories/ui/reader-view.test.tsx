import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import type { StoryBlock } from '../domain/story-blocks'

import { ReaderView, type ReaderViewProps } from './reader-view'

const text = '할머니는 창밖을 보며 이야기를 시작했습니다.'
const blocks: StoryBlock[] = [
  {
    id: 'p1',
    kind: 'text',
    text,
    marks: [],
    translation: 'Bà nhìn ra ngoài cửa sổ.',
    terms: [{ id: 't1', start: text.indexOf('창밖'), length: 2, source: 'manual', meaning: 'ngoài cửa sổ', transcription: null, partOfSpeech: null, lemma: null }],
  },
  { id: 'img', kind: 'image', assetId: 'a1', caption: 'Toa tàu' },
]

function props(overrides: Partial<ReaderViewProps> = {}): ReaderViewProps {
  return {
    storyId: 's1',
    status: 'ready',
    storyTitle: '강릉행 기차표',
    chapterTitle: '기차 안에서',
    number: 3,
    total: 12,
    chapterProgress: 0,
    inLibrary: true,
    onAddToLibrary: vi.fn(),
    onRetry: vi.fn(),
    hasTranslations: true,
    translationsShown: false,
    onTranslationsChange: vi.fn(),
    font: { canSmaller: true, canLarger: true, onSmaller: vi.fn(), onLarger: vi.fn() },
    liked: false,
    likeBusy: false,
    onLike: vi.fn(),
    previous: { id: 'c2', number: 2 },
    next: { id: 'c4', number: 4 },
    isCompleted: false,
    chapterCommentCount: 0,
    onOpenChapterComments: vi.fn(),
    blocks: {
      blocks,
      lang: 'ko',
      translationLang: 'vi',
      translationsShown: false,
      shownParagraphs: new Set(),
      onToggleParagraph: vi.fn(),
      counts: { p1: 7 },
      selectedId: null,
      highlightId: null,
      onOpenComments: vi.fn(),
      activeTermId: null,
      savedTermIds: new Set(),
      floating: true,
      onTermOpenChange: vi.fn(),
      termTitle: '',
      renderTerm: () => null,
      imageUrls: {},
      anchorOf: (id) => `story-block-${id}`,
    },
    panel: {
      layout: 'docked',
      open: false,
      tab: 'words',
      anchor: { at: 'view' },
      onTabChange: vi.fn(),
      onToggle: vi.fn(),
      onClose: vi.fn(),
      onSheetClosed: vi.fn(),
      lookup: <p>look-up pane</p>,
      words: <p>chapter words pane</p>,
      commentsTitle: 'Bình luận ở đoạn 1',
      comments: <p>thread</p>,
      announcement: '',
    },
    ...overrides,
  }
}

describe('ReaderView (S33, SCR-C-STORY-READER)', () => {
  it('shows skeletons while the chapter is read (ST-C-STORY-READER-LOADING)', async () => {
    await renderWithRouter(<ReaderView {...props({ status: 'loading' })} />)
    expect(screen.getByRole('status', { name: 'Đang tải…' })).toHaveAttribute('aria-busy', 'true')
  })

  it('tries again after a failed read (ST-C-STORY-READER-ERROR)', async () => {
    const onRetry = vi.fn()
    await renderWithRouter(<ReaderView {...props({ status: 'error', onRetry })} />)
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalled()
  })

  it('says the chapter is gone (ST-C-STORY-READER-NOT-FOUND)', async () => {
    await renderWithRouter(<ReaderView {...props({ status: 'notFound' })} />)
    expect(screen.getByText('Không tìm thấy chương')).toBeInTheDocument()
  })

  it('offers the library offline, or says it waits to sync (ST-C-STORY-READER-OFFLINE, ACT-C-STORY-READER-LIBRARY)', async () => {
    const onAddToLibrary = vi.fn()
    const { unmount } = await renderWithRouter(<ReaderView {...props({ status: 'offline', inLibrary: false, onAddToLibrary })} />)
    await userEvent.click(screen.getByRole('button', { name: 'Thêm vào thư viện' }))
    expect(onAddToLibrary).toHaveBeenCalled()
    unmount()
    await renderWithRouter(<ReaderView {...props({ status: 'offline', inLibrary: true })} />)
    expect(screen.getByText('Truyện đang chờ tải về máy. Kết nối mạng để hoàn tất.')).toBeInTheDocument()
  })

  it('asks for the next chapter from its start (ACT-C-STORY-READER-NEXT, AC-ST25)', async () => {
    const { router } = await renderWithRouter(<ReaderView {...props()} />)
    const before = Date.now()
    await userEvent.click(screen.getByRole('link', { name: 'Chương 4' }))
    expect(router.state.location.pathname).toBe('/stories/s1/chapters/c4')
    expect(router.state.location.state.chapterStartAt).toBeGreaterThanOrEqual(before)
  })

  it('reads the chapter in the story language with its place and the next chapter (ST-C-STORY-READER-LOADED, ACT-C-STORY-READER-NEXT)', async () => {
    const { container } = await renderWithRouter(<ReaderView {...props()} />)
    expect(screen.getByRole('heading', { level: 1, name: '기차 안에서' })).toHaveAttribute('lang', 'ko')
    expect(screen.getByText(/chương 3 trên 12/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Chương 4' })).toHaveAttribute('href', '/stories/s1/chapters/c4')
    expect(screen.getByRole('link', { name: 'Chương trước' })).toHaveAttribute('href', '/stories/s1/chapters/c2')
    expect(screen.getByRole('link', { name: 'Về trang truyện' })).toHaveAttribute('href', '/stories/s1')
    assertScreenContracts(container)
  })

  it('says the story ends or more is coming at the last chapter (ST-C-STORY-READER-END)', async () => {
    await renderWithRouter(<ReaderView {...props({ next: null, isCompleted: true })} />)
    expect(screen.getByText('Hết truyện. Cảm ơn bạn đã đọc!')).toBeInTheDocument()
  })

  it('likes the chapter from one control only, the heart on the reading bar (ACT-C-STORY-READER-LIKE, ST-C-STORY-READER-LIKED, UI-C-004)', async () => {
    const onLike = vi.fn()
    await renderWithRouter(<ReaderView {...props({ liked: true, onLike })} />)
    const likes = screen.getAllByRole('button', { pressed: true })
    expect(likes).toHaveLength(1)
    const button = likes[0]!
    expect(button).toHaveAccessibleName('Yêu thích')
    expect(screen.queryByRole('button', { name: 'Thích chương' })).toBeNull()
    await userEvent.click(button)
    expect(onLike).toHaveBeenCalled()
  })

  it('turns every translation on, or one paragraph at a time (ACT-C-STORY-READER-TRANSLATION, ACT-C-STORY-READER-PARAGRAPH-TRANSLATION)', async () => {
    const onTranslationsChange = vi.fn()
    const onToggleParagraph = vi.fn()
    await renderWithRouter(<ReaderView {...props({ onTranslationsChange, blocks: { ...props().blocks, onToggleParagraph } })} />)
    expect(screen.queryByText('Bà nhìn ra ngoài cửa sổ.')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Bản dịch' }))
    expect(onTranslationsChange).toHaveBeenCalledWith(true)
    await userEvent.click(screen.getByRole('button', { name: 'Bản dịch của đoạn này' }))
    expect(onToggleParagraph).toHaveBeenCalledWith('p1')
  })

  it('shows a translation under its paragraph in the translation language (ST-C-STORY-READER-TRANSLATION)', async () => {
    await renderWithRouter(<ReaderView {...props({ translationsShown: true, blocks: { ...props().blocks, translationsShown: true } })} />)
    expect(screen.getByText('Bà nhìn ra ngoài cửa sổ.')).toHaveAttribute('lang', 'vi')
  })

  it('opens a paragraph comments with its count, and the chapter comments (ST-C-STORY-READER-COMMENT-COUNTS, ACT-C-STORY-READER-COMMENTS)', async () => {
    const onOpenComments = vi.fn()
    const onOpenChapterComments = vi.fn()
    await renderWithRouter(<ReaderView {...props({ onOpenChapterComments, blocks: { ...props().blocks, onOpenComments } })} />)
    await userEvent.click(screen.getByRole('button', { name: '7 bình luận' }))
    expect(onOpenComments).toHaveBeenCalledWith('p1')
    await userEvent.click(screen.getByRole('button', { name: 'Bình luận chương' }))
    expect(onOpenChapterComments).toHaveBeenCalled()
  })

  it('opens a marked word (ACT-C-STORY-TERM-OPEN) and shows its meaning in a floating panel, or leaves it to the look-up tab', async () => {
    const onTermOpenChange = vi.fn()
    const { unmount } = await renderWithRouter(<ReaderView {...props({ blocks: { ...props().blocks, onTermOpenChange } })} />)
    await userEvent.click(screen.getByRole('button', { name: '창밖' }))
    expect(onTermOpenChange).toHaveBeenCalledWith('p1', 't1', true)
    unmount()
    const opened = { ...props().blocks, activeTermId: 't1', termTitle: 'Nghĩa của từ 창밖', renderTerm: () => <p>ngoài cửa sổ</p> }
    const second = await renderWithRouter(<ReaderView {...props({ blocks: opened })} />)
    expect(await screen.findByText('ngoài cửa sổ')).toBeInTheDocument()
    second.unmount()
    await renderWithRouter(<ReaderView {...props({ blocks: { ...opened, floating: false } })} />)
    expect(screen.queryByText('ngoài cửa sổ')).toBeNull()
  })

  it('keeps a Korean particle on the line of the marked word it follows (29.7, 목소리 / 로)', async () => {
    await renderWithRouter(<ReaderView {...props()} />)
    const glued = screen.getByRole('button', { name: '창밖' }).closest('.whitespace-nowrap')
    expect(glued?.textContent).toBe('창밖을')
    expect(screen.getByText('보며 이야기를 시작했습니다.', { exact: false }).closest('.whitespace-nowrap')).toBeNull()
  })

  it('tells a saved word apart from one still to learn (29.7, ST-C-STORY-TERM-SAVED)', async () => {
    const { unmount } = await renderWithRouter(<ReaderView {...props()} />)
    expect(screen.getByRole('button', { name: '창밖' })).not.toHaveAccessibleDescription()
    unmount()
    await renderWithRouter(<ReaderView {...props({ blocks: { ...props().blocks, savedTermIds: new Set(['t1']) }, panel: { ...props().panel, announcement: 'Đã lưu “창밖” vào Từ truyện: 강릉행 기차표' } })} />)
    expect(screen.getByRole('button', { name: '창밖' })).toHaveAccessibleDescription('Đã lưu vào bộ thẻ')
    expect(screen.getByText('Đã lưu “창밖” vào Từ truyện: 강릉행 기차표')).toHaveAttribute('role', 'status')
  })

  it('draws an image without network as a placeholder with its caption (ST-C-STORY-READER-IMAGE-OFFLINE)', async () => {
    await renderWithRouter(<ReaderView {...props()} />)
    expect(screen.getByText('Ảnh cần kết nối mạng')).toBeInTheDocument()
    expect(screen.getByText('Toa tàu')).toBeInTheDocument()
  })

  it('draws an image whose file fails to load as a placeholder, not a broken image (ST-C-STORY-READER-IMAGE-FAILED)', async () => {
    await renderWithRouter(<ReaderView {...props({ blocks: { ...props().blocks, imageUrls: { a1: 'https://media.example/a1.png' } } })} />)
    const image = screen.getByRole('img', { name: 'Toa tàu' })
    fireEvent.error(image)
    expect(screen.getByText('Không tải được ảnh')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Toa tàu' })).not.toBeInTheDocument()
    expect(screen.getByText('Toa tàu')).toBeInTheDocument()
  })

  it('changes the text size (ACT-C-STORY-READER-FONT)', async () => {
    const onLarger = vi.fn()
    await renderWithRouter(<ReaderView {...props({ font: { canSmaller: false, canLarger: true, onSmaller: vi.fn(), onLarger } })} />)
    await userEvent.click(screen.getByRole('button', { name: 'Cỡ chữ' }))
    expect(await screen.findByRole('button', { name: 'Chữ nhỏ hơn' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Chữ lớn hơn' }))
    expect(onLarger).toHaveBeenCalled()
  })

  it('opens the chapter panel from the reading bar on a computer (29.7, ACT-C-STORY-READER-PANEL)', async () => {
    const onToggle = vi.fn()
    await renderWithRouter(<ReaderView {...props({ panel: { ...props().panel, onToggle } })} />)
    expect(screen.queryByRole('complementary')).toBeNull()
    const toggles = screen.getByRole('group', { name: 'Tra cứu, từ vựng và bình luận của chương' })
    await userEvent.click(within(toggles).getByRole('button', { name: 'Từ vựng', expanded: false }))
    expect(onToggle).toHaveBeenCalledWith('words')
    await userEvent.click(within(toggles).getByRole('button', { name: 'Bình luận', expanded: false }))
    expect(onToggle).toHaveBeenCalledWith('comments')
  })

  it('shows look-up, chapter words and comments in a right column beside the text on a computer (29.7, ST-C-STORY-READER-PANEL)', async () => {
    const onTabChange = vi.fn()
    const onClose = vi.fn()
    await renderWithRouter(<ReaderView {...props({ panel: { ...props().panel, open: true, tab: 'comments', anchor: { at: 'block', blockId: 'p1' }, onTabChange, onClose } })} />)
    const panel = screen.getByRole('complementary', { name: 'Tra cứu, từ vựng và bình luận của chương' })
    expect(within(panel).getByRole('tab', { name: 'Bình luận', selected: true })).toBeInTheDocument()
    expect(within(panel).getByRole('heading', { name: 'Bình luận ở đoạn 1' })).toBeInTheDocument()
    expect(within(panel).getByText('thread')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bình luận', expanded: true })).toHaveAttribute('aria-controls', panel.id)
    await userEvent.click(within(panel).getByRole('tab', { name: 'Từ vựng chương' }))
    expect(onTabChange).toHaveBeenCalledWith('words')
    await userEvent.click(within(panel).getByRole('button', { name: 'Đóng' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('puts the panel in a sheet on a phone and its toggles at the bottom of the text (29.7)', async () => {
    const onToggle = vi.fn()
    const { unmount } = await renderWithRouter(<ReaderView {...props({ panel: { ...props().panel, layout: 'sheet', onToggle } })} />)
    expect(screen.queryByRole('dialog')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Từ vựng' }))
    expect(onToggle).toHaveBeenCalledWith('words')
    unmount()
    await renderWithRouter(<ReaderView {...props({ panel: { ...props().panel, layout: 'sheet', open: true, tab: 'lookup' } })} />)
    const sheet = await screen.findByRole('dialog', { name: 'Chương 3: 기차 안에서' })
    expect(within(sheet).getByRole('tab', { name: 'Tra cứu', selected: true })).toBeInTheDocument()
    expect(within(sheet).getByText('look-up pane')).toBeInTheDocument()
    expect(screen.queryByRole('complementary')).toBeNull()
  })

  it('shows estimated reading time in the reader header and renders quote callouts cleanly (M35)', async () => {
    const withQuote: StoryBlock[] = [
      ...blocks,
      { id: 'q1', kind: 'quote', text: '시간은 강물처럼 흐른다.', marks: [], translation: '', terms: [] },
    ]
    await renderWithRouter(<ReaderView {...props({ blocks: { ...props().blocks, blocks: withQuote } })} />)
    expect(screen.getByText('~1 phút đọc')).toBeInTheDocument()
    expect(screen.getByText('시간은 강물처럼 흐른다.').closest('blockquote')).toHaveAttribute('data-reading-text', '')
  })

  it('hides paragraph comment buttons by default on mobile and switches between chapter and paragraph comment modes (ST-C-STORY-READER-PARAGRAPH-COMMENT-MODE, ACT-C-STORY-READER-COMMENT-MODE)', async () => {
    const onToggle = vi.fn()
    const onOpenComments = vi.fn()
    await renderWithRouter(
      <ReaderView
        {...props({
          blocks: { ...props().blocks, onOpenComments },
          panel: { ...props().panel, layout: 'sheet', onToggle },
        })}
      />,
    )
    expect(screen.queryByRole('button', { name: '7 bình luận' })).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Bình luận' }))
    const chapterOption = await screen.findByRole('menuitem', { name: 'Bình luận chương' })
    expect(screen.getByRole('menuitem', { name: 'Bình luận đoạn' })).toBeInTheDocument()
    await userEvent.click(chapterOption)
    expect(onToggle).toHaveBeenCalledWith('comments')
    expect(screen.queryByRole('button', { name: '7 bình luận' })).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Bình luận' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Bình luận đoạn' }))
    const paragraphCommentButton = screen.getByRole('button', { name: '7 bình luận' })
    expect(paragraphCommentButton).toBeInTheDocument()
    expect(screen.getByText('Chọn đoạn để bình luận')).toHaveAttribute('role', 'status')
    const doneButton = screen.getByRole('button', { name: 'Xong' })
    expect(doneButton).toBeInTheDocument()

    await userEvent.click(paragraphCommentButton)
    expect(onOpenComments).toHaveBeenCalledWith('p1')

    await userEvent.click(doneButton)
    expect(screen.queryByRole('button', { name: '7 bình luận' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Từ vựng' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bình luận' })).toBeInTheDocument()
  })

  it.each([
    ['paper', 'scheme-paper'],
    ['sage', 'scheme-paper'],
    ['sepia', 'scheme-sepia'],
    ['night', 'dark'],
    ['amoled', 'dark'],
  ] as const)('pins the whole reading surface to the tone of the %s palette (ST-C-STORY-READER-THEME)', async (theme, tone) => {
    const { container } = await renderWithRouter(
      <ReaderView
        {...props({
          appearance: {
            theme,
            lineHeight: 'relaxed',
            fontFamily: 'serif',
            inlineComments: false,
            inlineTranslations: true,
            onThemeChange: vi.fn(),
            onLineHeightChange: vi.fn(),
            onFontFamilyChange: vi.fn(),
            onInlineCommentsChange: vi.fn(),
            onInlineTranslationsChange: vi.fn(),
          },
        })}
      />,
    )
    expect(container.querySelector('[data-slot="reader"]')).toHaveClass(tone)
    expect(container.querySelector('[data-slot="reader"]')).toHaveAttribute('data-reader-theme', theme)
  })

  it('controls eye-care page colors, font style, line height, and inline comments (ACT-C-STORY-READER-APPEARANCE)', async () => {
    const onThemeChange = vi.fn()
    const onLineHeightChange = vi.fn()
    const onFontFamilyChange = vi.fn()
    const onInlineCommentsChange = vi.fn()
    const { container } = await renderWithRouter(
      <ReaderView
        {...props({
          appearance: {
            theme: 'sepia',
            lineHeight: 'relaxed',
            fontFamily: 'serif',
            inlineComments: false,
            inlineTranslations: true,
            onThemeChange,
            onLineHeightChange,
            onFontFamilyChange,
            onInlineCommentsChange,
            onInlineTranslationsChange: vi.fn(),
          },
          blocks: { ...props().blocks, lineHeight: 'relaxed', fontFamily: 'serif', inlineComments: false },
        })}
      />,
    )
    expect(container.querySelector('[data-slot="reader"]')).toHaveAttribute('data-reader-theme', 'sepia')
    expect(container.querySelector('[data-slot="reader"]')).toHaveClass('scheme-sepia')
    expect(container.querySelector('[data-reading-text]')).toHaveClass('leading-10', 'reader-font-serif')
    expect(screen.queryByRole('button', { name: '7 bình luận' })).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Cỡ chữ' }))
    await userEvent.click(await screen.findByRole('radio', { name: 'Xanh trà' }))
    expect(onThemeChange).toHaveBeenCalledWith('sage')
    await userEvent.click(screen.getByRole('button', { name: 'Không chân' }))
    expect(onFontFamilyChange).toHaveBeenCalledWith('sans')
    await userEvent.click(screen.getByRole('button', { name: 'Gọn' }))
    expect(onLineHeightChange).toHaveBeenCalledWith('compact')
  })

  it('hides the per-paragraph translation buttons and frees their column when the reader turns them off (ACT-C-STORY-READER-APPEARANCE, ST-C-STORY-READER-TRANSLATION)', async () => {
    const onInlineTranslationsChange = vi.fn()
    const appearance = {
      theme: 'auto',
      lineHeight: 'normal',
      fontFamily: 'sans',
      inlineComments: false,
      inlineTranslations: false,
      onThemeChange: vi.fn(),
      onLineHeightChange: vi.fn(),
      onFontFamilyChange: vi.fn(),
      onInlineCommentsChange: vi.fn(),
      onInlineTranslationsChange,
    } as const
    const readerBlocks = { ...props().blocks, shownParagraphs: new Set(['p1']), inlineComments: false, inlineTranslations: false }
    const { container } = await renderWithRouter(<ReaderView {...props({ appearance, blocks: readerBlocks })} />)
    expect(screen.queryByRole('button', { name: 'Bản dịch của đoạn này' })).toBeNull()
    expect(screen.queryByText('Bà nhìn ra ngoài cửa sổ.')).toBeNull()
    expect(container.querySelector('#story-block-p1')).not.toHaveClass('flex')
    expect(screen.getByRole('button', { name: 'Bản dịch' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Cỡ chữ' }))
    await userEvent.click(await screen.findByRole('switch', { name: 'Dịch từng đoạn' }))
    expect(onInlineTranslationsChange.mock.calls[0]?.[0]).toBe(true)
  })

  it('still shows the whole chapter translation with the per-paragraph buttons off, and offers no switch without translations', async () => {
    const appearance = {
      theme: 'auto',
      lineHeight: 'normal',
      fontFamily: 'sans',
      inlineComments: true,
      inlineTranslations: false,
      onThemeChange: vi.fn(),
      onLineHeightChange: vi.fn(),
      onFontFamilyChange: vi.fn(),
      onInlineCommentsChange: vi.fn(),
      onInlineTranslationsChange: vi.fn(),
    } as const
    await renderWithRouter(<ReaderView {...props({ appearance, hasTranslations: false, blocks: { ...props().blocks, translationsShown: true, inlineTranslations: false } })} />)
    expect(screen.getByText('Bà nhìn ra ngoài cửa sổ.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cỡ chữ' }))
    expect(await screen.findByRole('switch', { name: 'Bình luận từng đoạn' })).toBeInTheDocument()
    expect(screen.queryByRole('switch', { name: 'Dịch từng đoạn' })).toBeNull()
  })

  it('opens the table of contents drawer, highlights the current chapter, and toggles library (ACT-C-STORY-READER-TOC)', async () => {
    const onToggleLibrary = vi.fn()
    await renderWithRouter(
      <ReaderView
        {...props({
          toc: {
            chapters: [
              { id: 'c2', number: 2, title: 'Đêm trước' },
              { id: 'c3', number: 3, title: '기차 안에서' },
              { id: 'c4', number: 4, title: 'Sáng hôm sau' },
            ],
            currentChapterId: 'c3',
            illustrationKey: null,
            libraryBusy: false,
            onToggleLibrary,
          },
        })}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Mục lục chương' }))
    const tocNav = await screen.findByRole('navigation', { name: 'Mục lục chương' })
    expect(within(tocNav).getByRole('link', { current: 'page' })).toHaveAttribute('href', '/stories/s1/chapters/c3')
    await userEvent.click(screen.getByRole('button', { name: 'Trong thư viện' }))
    expect(onToggleLibrary).toHaveBeenCalledTimes(1)
  })

  it('shows the bottom scrubber on mobile and toggles chrome on reading tap (ACT-C-STORY-READER-SCRUB, ACT-C-STORY-READER-IMMERSIVE)', async () => {
    const onScrub = vi.fn()
    const { container } = await renderWithRouter(
      <ReaderView
        {...props({
          chapterProgress: 0.4,
          onScrub,
          panel: { ...props().panel, layout: 'sheet' },
        })}
      />,
    )
    expect(screen.getByLabelText('Tua vị trí trong chương')).toHaveValue('40')
    const bar = container.querySelector('[data-part="rbar"]')!
    expect(bar).not.toHaveClass('-translate-y-full')
    await userEvent.click(screen.getByRole('heading', { level: 1, name: '기차 안에서' }))
    expect(bar).toHaveClass('-translate-y-full')
    await userEvent.click(screen.getByRole('heading', { level: 1, name: '기차 안에서' }))
    expect(bar).not.toHaveClass('-translate-y-full')
  })
})
