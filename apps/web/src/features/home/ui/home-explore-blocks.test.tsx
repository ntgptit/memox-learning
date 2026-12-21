import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'

import type { HomeCuratedState } from '../domain/home-blocks'
import type { HomeExamRow } from '../domain/home-exam-rows'
import { HomeCurated, HomeExams } from './home-explore-blocks'

const examRows: HomeExamRow[] = [
  { kind: 'running', attemptId: 't1', title: 'TOPIK I kỳ 102', progress: { answered: 23, total: 70, percent: (100 * 23) / 70 } },
  { kind: 'fresh', examId: 'e2', title: 'TOPIK II kỳ 96' },
  { kind: 'history', submitted: 3 },
]

const curatedReady: HomeCuratedState = {
  status: 'ready',
  decks: [
    { id: 'k1', name: '공항에서', nameLang: 'ko', detail: 'Ở sân bay', cardCount: 40 },
    { id: 'k2', name: '식당에서', nameLang: 'ko', detail: null, cardCount: 25 },
  ],
}

describe('HomeExams', () => {
  it('wraps non-strip rows in an elevated bento card without lg:grid and elevates the running TOPIK attempt with a badge and progress bar', async () => {
    const { container } = await renderWithRouter(<HomeExams part="sec-3/blk-2" head="sh" rows={examRows} />)
    expect(container.querySelector('section')).toHaveClass('h-full')
    const list = container.querySelector('ul')!
    expect(list).toHaveClass('bg-surface-raised', 'rounded-3xl', 'border', 'shadow-card-rest')
    expect(list).not.toHaveClass('lg:grid')

    const running = screen.getByRole('link', { name: /TOPIK I kỳ 102/ })
    expect(running).toHaveAttribute('href', '/exams/attempts/t1')
    expect(within(running).getByText('Đang làm dở')).toHaveAttribute('data-slot', 'badge')
    expect(within(running).getByText('Đã trả lời 23 trên 70')).toBeInTheDocument()
    expect(within(running).getByRole('progressbar', { name: 'Đã trả lời 23 trên 70' })).toHaveAttribute('aria-valuenow', '33')

    const fresh = screen.getByRole('link', { name: /TOPIK II kỳ 96/ })
    expect(fresh).toHaveAttribute('href', '/exams/e2')
    expect(within(fresh).queryByRole('progressbar')).toBeNull()

    const history = screen.getByRole('link', { name: /3 bài đã nộp/ })
    expect(history).toHaveAttribute('href', '/exams/history')
    expect(history.querySelector('[data-slot="mini-trophy"]')).not.toBeNull()
  })

  it('renders strip mode as a multi-column elevated strip', async () => {
    const { container } = await renderWithRouter(<HomeExams part="sec-3/blk-2" head="sh" rows={examRows} strip />)
    const list = container.querySelector('ul')!
    expect(list).toHaveClass('lg:grid', 'lg:grid-cols-3', 'lg:bg-surface-raised', 'lg:rounded-4xl')
  })
})

describe('HomeCurated', () => {
  it('renders elevated bento rows for non-strip mode and multi-column strip for lone mode', async () => {
    const onNear = vi.fn()
    const nonStrip = await renderWithRouter(<HomeCurated part="sec-3/blk-3" head="sh" curated={curatedReady} onNear={onNear} />)
    expect(onNear).toHaveBeenCalled()
    expect(nonStrip.container.querySelector('section')).toHaveClass('h-full')
    const list = nonStrip.container.querySelector('ul')!
    expect(list).toHaveClass('bg-surface-raised', 'rounded-3xl', 'shadow-card-rest')
    expect(list).not.toHaveClass('lg:grid')
    expect(screen.getByRole('link', { name: /공항에서/ })).toHaveAttribute('href', '/curated/k1')
    expect(screen.getByText('Ở sân bay, 40 thẻ')).toBeInTheDocument()
    expect(screen.getByText('25 thẻ')).toBeInTheDocument()
    nonStrip.unmount()

    const strip = await renderWithRouter(<HomeCurated part="sec-3/blk-3" head="sh" curated={curatedReady} onNear={vi.fn()} strip />)
    expect(strip.container.querySelector('ul')).toHaveClass('lg:grid', 'lg:grid-cols-3', 'lg:bg-surface-raised')
  })

  it('hides the section when ready with zero decks', async () => {
    const { container } = await renderWithRouter(
      <HomeCurated part="sec-3/blk-3" head="sh" curated={{ status: 'ready', decks: [] }} onNear={vi.fn()} />,
    )
    expect(container.querySelector('section')).toBeNull()
  })
})
