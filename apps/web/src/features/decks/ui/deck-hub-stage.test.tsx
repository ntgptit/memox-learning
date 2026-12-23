import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import type { LibraryPlan } from '../screens/library-plan'

import { DeckHubStage, DeckHubStageSkeleton, type DeckHubStageCard } from './deck-hub-stage'

const ko = { key: '1-2', label: 'KO → VI', firstLanguageId: 1, secondLanguageId: 2, count: 14 }
const en = { key: '3-2', label: 'EN → VI', firstLanguageId: 3, secondLanguageId: 2, count: 8 }
const review: LibraryPlan = { dueCount: 14, newCount: 75, step: 'review', targets: [ko], leadDeck: null }
const card: DeckHubStageCard = { word: '김치찌개', lang: 'ko', deck: 'Món ăn Hàn Quốc' }

async function stage(plan: LibraryPlan, extra: { label?: string; card?: DeckHubStageCard | null } = {}) {
  const result = await renderWithRouter(<DeckHubStage plan={plan} label={extra.label ?? 'Cả thư viện'} card={extra.card ?? null} />)
  return { ...result, block: (await screen.findByRole('region')) as HTMLElement }
}

describe('DeckHubStage (ACT-C-DECK-LIST-STUDY, ST-C-DECK-LIST-TODAY)', () => {
  const matchMedia = window.matchMedia
  afterEach(() => {
    window.matchMedia = matchMedia
  })

  it('is one dark block that names what waits in its heading and reviews from the only filled button', async () => {
    const { block } = await stage(review)
    expect(block).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'rounded-4xl')
    expect(block.parentElement).toHaveClass('shadow-paper-lift')
    expect(block).toHaveAccessibleName('14 thẻ đến hạn')
    expect(within(block).getByText('Cả thư viện')).toBeInTheDocument()
    expect(within(block).getByText('14')).toHaveClass('type-score')
    const action = within(block).getByRole('link', { name: 'Ôn tập 14 thẻ' })
    expect(action).toHaveAttribute('href', '/decks/review?first=1&second=2')
    expect(action).toHaveAttribute('data-primary-action')
    expect(within(block).getAllByRole('link')).toHaveLength(1)
  })

  it('says how many new cards are left beside the review hint, and keeps only that on a phone', async () => {
    const { block, unmount } = await stage(review)
    expect(within(block).getByText('Còn 75 thẻ mới chưa học')).toBeInTheDocument()
    expect(within(block).getByText('Ôn từ mọi bộ gốc theo thứ tự đến hạn.')).toHaveClass('max-md:hidden')
    unmount()
    const none = await stage({ ...review, newCount: 0 })
    expect(within(none.block).queryByText(/Còn \d+ thẻ mới/)).toBeNull()
    expect(within(none.block).getByText('Ôn từ mọi bộ gốc theo thứ tự đến hạn.')).not.toHaveClass('max-md:hidden')
  })

  it('shows the pair in view as its label', async () => {
    const { block } = await stage(review, { label: 'KO → VI' })
    expect(within(block).getByText('KO → VI')).toBeInTheDocument()
  })

  it('asks which pair to review when several pairs have cards due (ACT-C-DECK-LIST-TODAY-STEP)', async () => {
    const { block } = await stage({ ...review, targets: [en, { ...ko, count: 6 }] })
    await userEvent.click(within(block).getByRole('button', { name: 'Ôn tập 14 thẻ' }))
    expect(await screen.findByRole('menuitem', { name: 'EN → VI · 8' })).toHaveAttribute('href', '/decks/review?first=3&second=2')
    expect(screen.getByRole('menuitem', { name: 'KO → VI · 6' })).toHaveAttribute('href', '/decks/review?first=1&second=2')
  })

  it('learns the new cards when nothing is due (ST-C-DECK-LIST-STUDY-LEARN)', async () => {
    const { block } = await stage({ dueCount: 0, newCount: 9, step: 'learn', targets: [{ ...ko, count: 9 }], leadDeck: null })
    expect(block).toHaveAccessibleName('9 thẻ mới')
    expect(within(block).getByText('Không có thẻ đến hạn — học thêm từ mới nhé.')).toBeInTheDocument()
    expect(within(block).getByRole('link', { name: 'Học 9 thẻ mới' })).toHaveAttribute('href', '/decks/learn?first=1&second=2')
  })

  it('resumes an unfinished session before it learns (ST-C-DECK-LIST-STUDY-RESUME)', async () => {
    const { block } = await stage({ dueCount: 0, newCount: 4, step: 'resume', targets: [{ ...ko, count: 4 }], leadDeck: null })
    expect(block).toHaveAccessibleName('4 thẻ mới')
    expect(within(block).getByText('Học tiếp từ chỗ bạn dừng.')).toBeInTheDocument()
    expect(within(block).getByRole('link', { name: 'Tiếp tục học' })).toHaveAttribute('href', '/decks/learn?first=1&second=2')
  })

  it('says the day is done in words, with no number and no button (ST-C-DECK-LIST-NOTHING-TODAY)', async () => {
    const { block } = await stage({ dueCount: 0, newCount: 0, step: null, targets: [], leadDeck: null })
    expect(block).toHaveAccessibleName('Hôm nay xong rồi')
    expect(within(block).getByText('Không còn thẻ nào để học. Quay lại khi có thẻ đến hạn.')).toBeInTheDocument()
    expect(block.querySelector('.type-score')).toBeNull()
    expect(within(block).queryByRole('link')).toBeNull()
    expect(within(block).queryByRole('button')).toBeNull()
  })

  it('draws the first word of the lead deck on a study card, as decoration that hides at the largest text size', async () => {
    const { block } = await stage(review, { card })
    const object = block.querySelector('[data-slot="study-card"]')!
    expect(object.closest('[aria-hidden="true"]')).toHaveClass('large-type:hidden')
    expect(object).toHaveAttribute('data-size', 'compact')
    expect(within(object as HTMLElement).getByText('김치찌개')).toHaveAttribute('lang', 'ko')
  })

  it('draws the larger card with the name of its deck from 768 px', async () => {
    window.matchMedia = (query: string) => ({ ...matchMedia(query), matches: query === '(min-width: 48rem)' })
    const { block } = await stage(review, { card })
    const object = block.querySelector('[data-slot="study-card"]') as HTMLElement
    expect(object).toHaveAttribute('data-size', 'laptop')
    expect(within(object).getByText('Món ăn Hàn Quốc')).toBeInTheDocument()
  })

  it.each([
    ['there is no lead deck', null],
    ['the lead deck has no word yet', { ...card, word: '' }],
  ])('draws no card when %s', async (_name, without) => {
    const { block } = await stage(review, { card: without })
    expect(block.querySelector('[data-slot="study-card"]')).toBeNull()
  })

  it('names the grid row of its button, so the button stays under the words when the card is absent or hidden', async () => {
    const { block } = await stage(review)
    expect(within(block).getByRole('link').parentElement).toHaveClass('row-start-2', 'col-span-2')
  })

  it('keeps its place while the library is read', async () => {
    await renderWithRouter(<DeckHubStageSkeleton />)
    const busy = await screen.findByRole('status', { name: 'Đang tải…' })
    expect(busy).toHaveAttribute('aria-busy', 'true')
    expect(busy).toHaveClass('dark', 'bg-stage', 'rounded-4xl')
  })
})
