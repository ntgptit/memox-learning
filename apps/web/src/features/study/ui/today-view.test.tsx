import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { TodayScreen } from '../screens/today-screen'

import { TodayView } from './today-view'
import type { TodayLists, TodayPanel, TodayRow } from './today-view-types'

const deckListMock = vi.hoisted(() => ({ current: { status: 'loading' as const } as unknown }))

vi.mock('@/features/catalogue', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/catalogue')>()
  return { ...actual, useDeckList: () => deckListMock.current }
})

const row = (id: string, name: string, dueCount: number, newCount: number, mode: 'review' | 'learn', extra: Partial<TodayRow> = {}): TodayRow => ({
  id,
  name,
  dueCount,
  newCount,
  target: { to: mode === 'review' ? '/decks/$deckId/review' : '/decks/$deckId/learn', params: { deckId: id } },
  ...extra,
})

const ready: TodayLists = {
  status: 'ready',
  due: [row('a', 'Món ăn Hàn Quốc', 6, 2, 'review'), row('b', 'Business English', 3, 0, 'review')],
  fresh: [row('c', 'Du lịch Seoul', 0, 10, 'learn')],
  dueTotal: 9,
  newTotal: 10,
  reviewAll: { count: 9, pair: null, target: { to: '/decks/review', search: { first: 1, second: 2 } } },
  learnAll: { count: 10, pair: null, target: { to: '/decks/learn', search: { first: 1, second: 2 } } },
}

const week = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'].map((day, index) => ({ day, studied: index < 3, today: index === 3 }))

const panel: TodayPanel = {
  progress: { state: 'in-progress', done: 12, due: 28, total: 40, percent: 30 },
  streak: { current: 15, longest: 32, longestRange: { from: '2026-10-01', to: '2026-11-01' }, studiedToday: false, week },
  note: { kind: 'keep' },
  latest: { isToday: false, day: '2026-12-09', elapsed: '18:00', cards: 42 },
}

const draw = (lists: TodayLists, side: TodayPanel | 'unavailable' | null = panel) => renderWithRouter(<TodayView dateLabel="Thứ Tư, 9 tháng 12" lists={lists} panel={side} />)

describe('TodayView', () => {
  it('announces loading with framed bento skeletons and draws no list (ST-C-TODAY-LOADING)', async () => {
    const { container } = await draw({ status: 'loading' }, null)
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Đang tải')
    expect(status).toHaveClass('sr-only', 'type-meta')
    expect(status.closest('[aria-busy="true"]')).not.toBeNull()
    expect(container.querySelectorAll('.bg-surface-raised [data-slot="skeleton"]').length).toBeGreaterThan(0)
    expect(screen.queryByRole('list')).toBeNull()
    assertScreenContracts(container)
  })

  it('shows the read error in a bento card and no partial list (ST-C-TODAY-ERROR)', async () => {
    const { container } = await draw({ status: 'error' })
    expect(screen.getByText(/Không đọc được bộ thẻ trên máy/)).toBeInTheDocument()
    expect(screen.getByRole('alert').parentElement).toHaveClass('bg-surface-raised')
    expect(screen.queryByRole('link', { name: /Ôn tất cả/ })).toBeNull()
    expect(screen.getByRole('link', { name: /ngày liên tiếp/ })).toBeInTheDocument()
    assertScreenContracts(container)
  })

  it('says there is nothing today inside a bento card with a direct link to decks (ST-C-TODAY-EMPTY, ACT-C-TODAY-DECKS)', async () => {
    const { container } = await draw({ ...ready, due: [], fresh: [], dueTotal: 0, newTotal: 0, reviewAll: null, learnAll: null })
    expect(screen.getByText('Hôm nay chưa có gì để học')).toBeInTheDocument()
    expect(container.querySelector('.bg-surface-raised [data-slot="empty"]')).not.toBeNull()
    expect(screen.getByRole('link', { name: 'Mở Bộ thẻ' })).toHaveAttribute('href', '/decks')
    assertScreenContracts(container)
  })

  it('lists the decks due and new in a unified bento card under the obsidian stage with direct deck links and study actions (ST-C-TODAY-LOADED, ACT-C-TODAY-OPEN-DECK)', async () => {
    const { container } = await draw(ready)
    expect(container.firstElementChild).toHaveClass('bg-surface-tint')
    expect(container.querySelector('[data-part="band"]')).toHaveClass('bg-stage')
    expect(screen.getByRole('heading', { level: 1, name: 'Hôm nay' })).toBeInTheDocument()
    expect(screen.getByText('Thứ Tư, 9 tháng 12. 9 thẻ đến hạn trong 2 bộ, 10 thẻ mới trong 1 bộ.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ôn tất cả 9 thẻ' })).toHaveAttribute('href', '/decks/review?first=1&second=2')
    expect(screen.getByRole('link', { name: 'Học 10 thẻ mới' })).toHaveAttribute('href', '/decks/learn?first=1&second=2')
    expect(screen.getByText('Cần ôn hôm nay')).toBeInTheDocument()
    expect(screen.getByText('Chưa học mới')).toBeInTheDocument()
    const due = screen.getByRole('region', { name: 'Đến hạn ôn' })
    expect(due.parentElement).toHaveClass('bg-surface-raised', 'gap-8', 'lg:col-span-7', 'xl:col-span-8')
    const panelEl = screen.getByRole('complementary', { name: 'Tiến độ hôm nay' })
    expect(panelEl).toHaveClass('bg-surface-raised', 'lg:col-span-5', 'xl:col-span-4')
    expect(panelEl).not.toHaveClass('justify-between')
    expect(panelEl.parentElement).toBe(due.parentElement?.parentElement)
    expect(within(due).getByText('6 thẻ đến hạn, 2 thẻ mới')).toBeInTheDocument()
    const deckLink = within(due).getByRole('link', { name: 'Món ăn Hàn Quốc' })
    expect(deckLink).toHaveAttribute('href', '/decks/a')
    expect(deckLink.querySelector('[data-free-name]')?.textContent).toBe('Món ăn Hàn Quốc')
    expect(within(due).getByRole('link', { name: 'Ôn tập — Món ăn Hàn Quốc' })).toHaveAttribute('href', '/decks/a/review')
    const fresh = screen.getByRole('region', { name: 'Thẻ mới' })
    expect(within(fresh).getByRole('link', { name: 'Du lịch Seoul' })).toHaveAttribute('href', '/decks/c')
    expect(within(fresh).getByRole('link', { name: 'Học mới — Du lịch Seoul' })).toHaveAttribute('href', '/decks/c/learn')
    expect(screen.getByRole('link', { name: 'Học' })).toHaveAttribute('href', '/study')
    assertScreenContracts(container)
  })

  it('draws the light-paper deck cover thumbnail with CoverIllustration on every deck row (M34, SC47)', async () => {
    const { container } = await draw(ready)
    const thumbs = container.querySelectorAll('[data-slot="deck-cover-thumb"][data-object=""]')
    expect(thumbs).toHaveLength(3)
    for (const thumb of thumbs) expect(thumb.querySelector('[data-slot="cover-illustration"]')).not.toBeNull()
  })

  it('shows multi-pair pills and 2-layer progress bars when deck metadata is enriched', async () => {
    const enriched: TodayLists = {
      ...ready,
      due: [row('a', 'Món ăn Hàn Quốc', 6, 2, 'review', { pair: 'KO → VI', cardCount: 20, learnedPercent: 40, inProgressPercent: 75 })],
      fresh: [row('c', 'Business English', 0, 10, 'learn', { pair: 'EN → VI', cardCount: 10, learnedPercent: 0, inProgressPercent: 0 })],
    }
    const { container } = await draw(enriched)
    expect(screen.getByText('KO → VI')).toBeInTheDocument()
    expect(screen.getByText('EN → VI')).toBeInTheDocument()
    const bars = container.querySelectorAll('[data-slot="progress"]')
    expect(bars).toHaveLength(2)
    expect(bars[0]?.querySelector('[data-slot="progress-secondary"]')).not.toBeNull()
  })

  it('names the pair on the buttons when the decks span several pairs (ST-C-TODAY-MULTI-PAIR)', async () => {
    await draw({ ...ready, reviewAll: { ...ready.reviewAll!, count: 5, pair: 'KO → VI' } })
    expect(screen.getByRole('link', { name: 'Ôn 5 thẻ (KO → VI)' })).toBeInTheDocument()
  })

  it('shows the progress, the week and the streak row into /stats/streak with its nudge', async () => {
    await draw(ready)
    expect(screen.getByText('12 trên 40 thẻ, 30%')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem').filter((item) => item.textContent?.includes('đã học'))).toHaveLength(3)
    expect(screen.getByText(/T5: chưa học \(hôm nay\)/)).toBeInTheDocument()
    const streak = screen.getByRole('link', { name: /15 ngày liên tiếp/ })
    expect(streak).toHaveAttribute('href', '/stats/streak')
    expect(streak).toHaveTextContent('Học hôm nay để giữ chuỗi')
    expect(screen.getByText(/Ngày học gần nhất/)).toBeInTheDocument()
  })

  it('says there is nothing to count without a percentage (ST-C-TODAY-NO-PROGRESS)', async () => {
    await draw(ready, { ...panel, progress: { state: 'idle', done: 0, due: 0, total: 0, percent: null } })
    expect(screen.getByText('Hôm nay chưa có thẻ nào để tính tiến độ.')).toBeInTheDocument()
    expect(screen.queryByText(/%/)).toBeNull()
  })

  it('invites to a first streak before any study day', async () => {
    await draw(ready, { ...panel, streak: { ...panel.streak, current: 0, longest: 0, longestRange: null }, note: { kind: 'none' }, latest: null })
    expect(screen.getByRole('link', { name: 'Bắt đầu chuỗi học đầu tiên' })).toBeInTheDocument()
  })

  it('leaves the panel out when it cannot be read', async () => {
    await draw(ready, 'unavailable')
    expect(screen.queryByRole('complementary')).toBeNull()
  })

  it('keeps inProgressPercent on the same SRS box denominator as deckLearnedPercent when cards are excluded', async () => {
    deckListMock.current = {
      status: 'ready',
      data: {
        languages: [
          { id: '1', code: 'ko', name: 'Korean', textDirection: 'ltr' },
          { id: '2', code: 'vi', name: 'Vietnamese', textDirection: 'ltr' },
        ],
        decks: [
          {
            id: 'd-excluded',
            ownerId: 'u1',
            parentId: null,
            firstName: 'Bộ có thẻ loại trừ',
            secondName: '',
            firstLanguageId: 1,
            secondLanguageId: 2,
            author: null,
            place: null,
            note: null,
            link: null,
            illustrationKey: null,
            hidden: false,
            sortOrder: 0,
            createdAt: '2026-12-01T00:00:00Z',
            updatedAt: '2026-12-01T00:00:00Z',
            summary: {
              cardCount: 20,
              dueCount: 1,
              newCount: 5,
              learnedCount: 4,
              learningCount: 1,
              earlyLearningCount: 1,
              lateLearningCount: 0,
              playableCount: 10,
              progressPercent: 40,
              subDeckCount: 0,
              coverCardId: null,
            },
          },
        ],
        pairs: [{ firstLanguageId: 1, secondLanguageId: 2 }],
        deckIdsWithCards: ['d-excluded'],
      },
    }
    const { container } = await renderWithRouter(<TodayScreen />)
    const due = await screen.findByRole('region', { name: 'Đến hạn ôn' })
    const bar = within(due).getByRole('progressbar')
    expect(bar).toHaveAttribute('aria-valuenow', '40')
    const secondary = container.querySelector('[data-part="side/sec/rows/row"] [data-slot="progress-secondary"]')
    expect(secondary).not.toBeNull()
    expect(secondary).toHaveStyle({ inlineSize: '50%' })
  })
})
