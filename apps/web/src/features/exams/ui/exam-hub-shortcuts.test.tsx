import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'

import { ExamHubShortcuts } from './exam-hub-shortcuts'

const links = async () => within(await screen.findByRole('navigation', { name: 'Cách luyện' })).getAllByRole('link')

describe('ExamHubShortcuts', () => {
  it('lists the six ways to practise, each with a short name and what it is for', async () => {
    await renderWithRouter(<ExamHubShortcuts beside />)
    expect((await links()).map((link) => [link.getAttribute('href'), link.textContent.replaceAll('\u00a0', ' ')])).toEqual([
      ['/exams/sprint', 'Luyện nhanh5 phút, ưu tiên câu từng sai'],
      ['/exams/mistakes', 'Câu saiTự gom câu sai để ôn lại'],
      ['/exams/arena', 'Đấu trườngThi theo đợt, có chứng nhận'],
      ['/exams/placement', 'Đo trình độƯớc lượng cấp hiện tại'],
      ['/exams/writing', 'Luyện viếtViết trên giấy ô, có nhận xét'],
      ['/exams/listening', 'Luyện ngheChép chính tả từng câu'],
    ])
  })

  it('counts the mistakes due today on the tile and in words, once for a screen reader', async () => {
    await renderWithRouter(<ExamHubShortcuts mistakeSummary={{ dueCount: 12, total: 40 }} beside />)
    const mistakes = await screen.findByRole('link', { name: /Câu sai/ })
    expect(within(mistakes).getByText('12 câu đến hạn ôn hôm nay')).toBeInTheDocument()
    expect(within(mistakes).getByText('12').closest('[aria-hidden="true"]')).not.toBeNull()
  })

  it('says how many mistakes are kept when none is due, with no number on the tile', async () => {
    await renderWithRouter(<ExamHubShortcuts mistakeSummary={{ dueCount: 0, total: 40 }} beside />)
    const mistakes = await screen.findByRole('link', { name: /Câu sai/ })
    expect(within(mistakes).getByText('40 câu trong sổ, chưa đến hạn ôn')).toBeInTheDocument()
    expect(within(mistakes).queryByText('0')).toBeNull()
  })

  it('lies flat on the page: no card around a shortcut', async () => {
    const { container } = await renderWithRouter(<ExamHubShortcuts beside />)
    await links()
    for (const link of await links()) expect(link).toHaveClass('rounded-2xl')
    expect(container.querySelector('[data-surface]')).toBeNull()
    expect(container.querySelector('[class*="shadow-"]')).toBeNull()
  })

  it('gives each name a wider cell at the largest text size, so none breaks in two', async () => {
    const { container } = await renderWithRouter(<ExamHubShortcuts beside />)
    await links()
    expect(container.querySelector('ul')).toHaveClass('large-type:grid-cols-2', 'large-type:md:grid-cols-3')
  })

  it('keeps the ways apart in the column beside the dark block at the largest text size, where the names and lines fill its height', async () => {
    const { container } = await renderWithRouter(<ExamHubShortcuts beside />)
    await links()
    expect(container.querySelector('ul')).toHaveClass('lg:gap-y-0', 'large-type:lg:gap-y-3')
  })

  it('turns into a column with the descriptions shown only when it stands beside the dark block', async () => {
    const { container, unmount } = await renderWithRouter(<ExamHubShortcuts beside />)
    await links()
    expect(container.querySelector('ul')).toHaveClass('grid-cols-3', 'md:grid-cols-6', 'lg:flex-col')
    expect(screen.getByText('Ước lượng cấp hiện tại')).toHaveClass('sr-only', 'lg:not-sr-only')
    unmount()
    const alone = await renderWithRouter(<ExamHubShortcuts beside={false} />)
    await links()
    expect(alone.container.querySelector('ul')).not.toHaveClass('lg:flex-col')
    expect(screen.getByText('Ước lượng cấp hiện tại')).not.toHaveClass('lg:not-sr-only')
  })
})
