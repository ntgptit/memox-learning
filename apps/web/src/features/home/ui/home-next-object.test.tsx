import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { renderWithRouter } from '../../../../tests/router'

import type { HomeNext } from '../domain/home-plan'
import { HomeNextBlock } from './home-next'
import { HomeNextObject } from './home-next-object'
import type { HomeSlide } from './home-view-types'

class FakeUtterance {
  text: string
  lang = ''
  rate = 1
  voice: SpeechSynthesisVoice | null = null
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor(text: string) {
    this.text = text
  }
}

const reviewWithCard: HomeNext = {
  kind: 'review',
  count: 8,
  deckCount: 2,
  target: { kind: 'today' },
  decks: [],
  card: {
    deckName: 'Món ăn Hàn Quốc',
    text: '김치찌개',
    transcription: 'gim-chi-jji-gae',
    lang: 'ko',
    meaning: 'Canh kim chi',
    meaningLang: 'vi',
  },
}

const learnSlide: HomeSlide = {
  next: {
    kind: 'learn',
    count: 5,
    deckCount: 1,
    target: { kind: 'deck', deckId: 'd1' },
    decks: [],
    card: {
      deckName: 'Du lịch',
      text: '여권',
      transcription: 'yeo-gwon',
      lang: 'ko',
      meaning: 'Hộ chiếu',
      meaningLang: 'vi',
    },
  },
  link: { to: '/decks/$deckId/learn', params: { deckId: 'd1' } },
  what: 'home.next.learn.what',
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('HomeNextObject', () => {
  it('stays decorative and non-interactive by default for compact mobile and tablet previews', () => {
    const { container } = renderWithIntl(<HomeNextObject next={reviewWithCard} />)
    const card = container.querySelector('[data-slot="study-card"]')
    expect(card).toHaveAttribute('aria-hidden', 'true')
    expect(card).not.toHaveClass('motion-hero-preview')
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByText('Canh kim chi')).toBeNull()
  })

  it('keeps only the word readable on the shrunken preview and draws the deck name and the prompt as plain lines', () => {
    const { container } = renderWithIntl(<HomeNextObject next={reviewWithCard} />)
    expect(screen.getByText('김치찌개')).toHaveAttribute('lang', 'ko')
    expect(screen.queryByText('Món ăn Hàn Quốc')).toBeNull()
    expect(screen.queryByText('gim-chi-jji-gae')).toBeNull()
    expect(screen.queryByText('Bạn còn nhớ nghĩa không?')).toBeNull()
    expect(container.querySelectorAll('[data-slot="preview-line"]')).toHaveLength(2)
  })

  it('adds desktop hover preview, TTS speak when voice exists, and peek-meaning toggle that resets across words', () => {
    const spoken: FakeUtterance[] = []
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    vi.stubGlobal('speechSynthesis', {
      speak: (utterance: FakeUtterance) => spoken.push(utterance),
      cancel: vi.fn(),
      getVoices: () => [{ lang: 'ko-KR' }],
    })
    const { container, rerender } = renderWithIntl(<HomeNextObject next={reviewWithCard} interactive />)
    const card = container.querySelector('[data-slot="study-card"]')
    expect(card).toHaveAttribute('data-size', 'stage')
    expect(card).toHaveClass('motion-hero-preview')
    expect(card).not.toHaveAttribute('aria-hidden')

    const header = container.querySelector('[data-slot="study-card-header"]')!
    const footer = container.querySelector('[data-slot="study-card-footer"]')!
    const speakBtn = within(header as HTMLElement).getByRole('button', { name: 'Nghe phát âm' })
    expect(speakBtn).toHaveClass('text-foreground')
    fireEvent.click(speakBtn)
    expect(spoken).toHaveLength(1)
    expect(spoken[0]?.text).toBe('김치찌개')
    expect(spoken[0]?.lang).toBe('ko')

    expect(within(footer as HTMLElement).queryByRole('button')).toBeNull()
    expect(screen.queryByText('Canh kim chi')).toBeNull()
    const peekBtn = within(header as HTMLElement).getByRole('button', { name: 'Xem nghĩa' })
    expect(peekBtn).toHaveAttribute('aria-expanded', 'false')
    expect(peekBtn).toHaveClass('text-link', 'hover:text-link', 'aria-expanded:text-link')
    fireEvent.click(peekBtn)
    expect(within(footer as HTMLElement).getByText('Canh kim chi')).toHaveAttribute('lang', 'vi')
    expect(within(header as HTMLElement).getByRole('button', { name: 'Ẩn nghĩa' })).toHaveAttribute('aria-expanded', 'true')

    rerender(<HomeNextObject next={learnSlide.next} interactive />)
    expect(screen.queryByText('Hộ chiếu')).toBeNull()
    expect(screen.getByRole('button', { name: 'Xem nghĩa' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('draws the assignment ticket due date as a Badge consistent with HomeClasses', () => {
    const assignment: HomeNext = {
      kind: 'assignment',
      assignment: {
        id: 'a1',
        examId: 'e1',
        examTitle: 'Đề luyện tập 05',
        className: 'Lớp Sơ cấp 2A',
        teacherName: 'Cô Lan',
        mode: 'practice',
        dueAt: null,
        attemptsLeft: null,
        classMark: '2A',
      },
    }
    const { container } = renderWithIntl(<HomeNextObject next={assignment} />)
    const badge = container.querySelector('[data-slot="badge"]')
    expect(badge).not.toBeNull()
    expect(badge).toHaveTextContent('Chưa đặt hạn')
  })

  it('omits speak when no voice matches and omits peek when the card has no meaning', () => {
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    vi.stubGlobal('speechSynthesis', { speak: vi.fn(), cancel: vi.fn(), getVoices: () => [] })
    const noMeaning: HomeNext = {
      ...reviewWithCard,
      card: { deckName: 'Món ăn', text: '국수', transcription: null, lang: 'ko', meaning: null, meaningLang: '' },
    }
    const { container } = renderWithIntl(<HomeNextObject next={noMeaning} interactive />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(container.querySelector('[data-slot="study-card"]')).toHaveAttribute('aria-hidden', 'true')
  })
})

describe('HomeNextBlock carousel DOM order and peek reset with interactive desktop card', () => {
  it('places the desktop object column before text, renders interactive StudyCard at 1:1 stage scale without zoom, and resets peek on slide switch', async () => {
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    vi.stubGlobal('speechSynthesis', {
      speak: vi.fn(),
      cancel: vi.fn(),
      getVoices: () => [{ lang: 'ko-KR' }],
    })
    const examSlide: HomeSlide = {
      next: { kind: 'exam', attempt: { attemptId: 't1', examTitle: 'TOPIK I', mode: 'practice', skill: 'reading', answeredCount: 5, questionCount: 40 } },
      link: { to: '/exams/attempts/$attemptId', params: { attemptId: 't1' } },
      what: 'home.next.exam.what',
    }
    const slides: HomeSlide[] = [
      { next: reviewWithCard, link: { to: '/study/today' }, what: 'home.next.review.what' },
      examSlide,
    ]
    await renderWithRouter(<HomeNextBlock slides={slides} />)
    const active = screen.getByRole('group', { name: 'Việc 1 / 2' })
    const obj = active.querySelector('[data-part="band/hero2/obj"]')!
    const txt = active.querySelector('[data-part="band/hero2/txt"]')!
    expect(obj.compareDocumentPosition(txt) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(obj).toHaveClass('xl:order-2')
    expect(txt).toHaveClass('xl:order-1')
    expect(obj.querySelector('.zoom-hero-desk')).toBeNull()
    expect(obj.querySelector('[data-slot="study-card"]')).toHaveAttribute('data-size', 'stage')
    const buttons = within(active).getAllByRole('button')
    expect(buttons.at(-1)).toHaveAccessibleName('Việc sau')
    const meta = active.querySelector('[data-part="band/hero2/txt/meta"]')!
    expect(meta).toHaveClass('rounded-full', 'border', 'border-border', 'bg-card')

    fireEvent.click(within(active).getByRole('button', { name: 'Xem nghĩa' }))
    expect(within(active).getByText('Canh kim chi')).toBeInTheDocument()

    fireEvent.click(within(active).getByRole('button', { name: 'Việc sau: đề đang làm dở' }))
    const second = screen.getByRole('group', { name: 'Việc 2 / 2' })
    expect(second.querySelector('[data-part="band/hero2/obj"] .zoom-hero-desk')).not.toBeNull()

    fireEvent.click(within(second).getByRole('button', { name: 'Việc trước' }))
    const returned = screen.getByRole('group', { name: 'Việc 1 / 2' })
    expect(within(returned).queryByText('Canh kim chi')).toBeNull()
    expect(within(returned).getByRole('button', { name: 'Xem nghĩa' })).toHaveAttribute('aria-expanded', 'false')
  })
})
