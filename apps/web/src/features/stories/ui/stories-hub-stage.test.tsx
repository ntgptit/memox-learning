import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'

import type { StoriesStage, StoryShelfItem } from '../domain/story-shelf-model'

import { StoriesHubStage } from './stories-hub-stage'

const reading = { chapterId: 'c3', chapterNumber: 3, chapterCount: 12, percent: 35, isFinished: false }

function item(id: string, overrides: Partial<StoryShelfItem> = {}): StoryShelfItem {
  return { id, title: `이야기 ${id}`, titleLang: 'ko', level: 'Sơ cấp 1', image: undefined, illustrationKey: null, chapterCount: 12, reading: null, ...overrides }
}

const keepReading: StoriesStage = { kind: 'continue', story: { ...item('a'), reading } }

const matchMedia = window.matchMedia

describe('StoriesHubStage (S31, SCR-C-READ)', () => {
  afterEach(() => {
    window.matchMedia = matchMedia
  })

  it('holds the story to keep reading: its place, the share read and the only filled button (ST-C-READ-LOADED)', async () => {
    const { container } = await renderWithRouter(<StoriesHubStage stage={keepReading} />)
    const band = container.querySelector('[data-part="band"]')
    expect(band).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'bg-stage-story', 'rounded-4xl')
    expect(screen.getByText('Đọc tiếp')).toHaveClass('rounded-full', 'bg-card')
    expect(screen.getByRole('heading', { level: 2, name: '이야기 a' })).toHaveAttribute('lang', 'ko')
    expect(screen.getByText('Chương 3 trên 12')).toBeInTheDocument()
    expect(container.querySelector('[data-part="band/score/b"]')).toHaveTextContent('35%')
    expect(container.querySelector('[data-part="band/score/b"]')).toHaveClass('type-score')
    expect(container.querySelector('[data-part="band/score/u"]')).toHaveTextContent('đã đọc')
    expect(screen.getByRole('progressbar', { name: 'Đã đọc 35% truyện' })).toBeInTheDocument()
    const primary = screen.getByRole('link', { name: 'Đọc tiếp chương 3' })
    expect(primary).toHaveAttribute('href', '/stories/a/chapters/c3')
    expect(primary).toHaveAttribute('data-primary-action')
    expect(container.querySelectorAll('[data-primary-action]')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Trang truyện' })).toHaveAttribute('href', '/stories/a')
  })

  it('keeps the cover as decoration inside the block', async () => {
    const { container } = await renderWithRouter(<StoriesHubStage stage={keepReading} />)
    const cover = container.querySelector('[data-part="band/scl"]')
    expect(cover).toHaveAttribute('aria-hidden', 'true')
    expect(cover?.querySelector('[data-slot="story-book"]')).not.toBeNull()
    expect(cover).toHaveClass('self-center', 'large-type:hidden')
  })

  it('shows the level on the cover only where the cover is wide enough to hold it', async () => {
    const phone = await renderWithRouter(<StoriesHubStage stage={keepReading} />)
    expect(phone.container.querySelector('[data-part="band/scl"] [data-chip]')).toBeNull()
    phone.unmount()
    window.matchMedia = (query: string) => ({ ...matchMedia(query), matches: query === '(min-width: 48rem)' })
    const desktop = await renderWithRouter(<StoriesHubStage stage={keepReading} />)
    expect(desktop.container.querySelector('[data-part="band/scl"] [data-chip]')).toHaveTextContent('Sơ cấp 1')
  })

  it('invites a library story that was never opened, with its chapters as the figure (ST-C-READ-START)', async () => {
    const { container } = await renderWithRouter(<StoriesHubStage stage={{ kind: 'start', story: item('b'), inLibrary: true }} />)
    expect(screen.getByText('Thư viện của tôi')).toHaveClass('rounded-full', 'bg-card')
    expect(screen.getByRole('heading', { level: 2, name: '이야기 b' })).toBeInTheDocument()
    expect(container.querySelector('[data-part="band/meta"]')).toHaveTextContent('Sơ cấp 1')
    expect(container.querySelector('[data-part="band/score/b"]')).toHaveTextContent('12')
    expect(container.querySelector('[data-part="band/score/u"]')).toHaveTextContent('chương')
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    const primary = screen.getByRole('link', { name: 'Xem truyện' })
    expect(primary).toHaveAttribute('href', '/stories/b')
    expect(primary).toHaveAttribute('data-primary-action')
    expect(screen.queryByRole('link', { name: 'Trang truyện' })).not.toBeInTheDocument()
  })

  it('names the newest story when the library has nothing left to open (ST-C-READ-START)', async () => {
    await renderWithRouter(<StoriesHubStage stage={{ kind: 'start', story: item('c', { level: '' }), inLibrary: false }} />)
    expect(screen.getByText('Truyện mới')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Xem truyện' })).toHaveAttribute('href', '/stories/c')
  })
})
