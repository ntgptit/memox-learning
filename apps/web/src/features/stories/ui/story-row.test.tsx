import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'

import type { StoryShelfItem } from '../screens/stories-model'

import { StoryRow } from './story-row'

function item(overrides: Partial<StoryShelfItem> = {}): StoryShelfItem {
  return { id: 'a', title: '강릉행 기차표', titleLang: 'ko', level: 'Sơ cấp 2', image: undefined, illustrationKey: null, chapterCount: 12, reading: null, ...overrides }
}

function row(story: StoryShelfItem) {
  return renderWithRouter(
    <ul>
      <StoryRow story={story} />
    </ul>,
  )
}

describe('StoryRow (S31, phone row of a story)', () => {
  it('is one link to the story page with a small cover, the title and the chapters with the level', async () => {
    const { container } = await row(item())
    const link = screen.getByRole('link', { name: /^강릉행 기차표/ })
    expect(link).toHaveAttribute('href', '/stories/a')
    expect(link).toHaveClass('flex', 'min-h-20', 'items-center')
    expect(screen.getByText('강릉행 기차표')).toHaveAttribute('lang', 'ko')
    expect(screen.getByText('강릉행 기차표')).toHaveClass('truncate')
    expect(screen.getByText('12 chương, Sơ cấp 2')).toBeInTheDocument()
    expect(container.querySelector('[data-slot="story-book"]')).toHaveAttribute('data-size', 's')
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(container.querySelector('[data-slot="story-book"]')?.closest('[aria-hidden="true"]')).not.toBeNull()
  })

  it('says the chapters alone for a story without a level', async () => {
    await row(item({ level: '' }))
    expect(screen.getByText('12 chương')).toBeInTheDocument()
  })

  it('shows the reading place and how far the story was read', async () => {
    await row(item({ reading: { chapterId: 'c3', chapterNumber: 3, chapterCount: 12, percent: 20, isFinished: false } }))
    expect(screen.getByText('Chương 3 trên 12')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Chương 3 trên 12' })).toHaveAttribute('aria-valuenow', '20')
  })

  it('says a finished story was read to the end', async () => {
    await row(item({ reading: { chapterId: 'c12', chapterNumber: 12, chapterCount: 12, percent: 100, isFinished: true } }))
    expect(screen.getByText('Đã đọc hết')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Đã đọc hết' })).toHaveAttribute('aria-valuenow', '100')
  })
})
