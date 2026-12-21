import { act, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearReadCache } from '@/shared/hooks/use-live-read'
import { answer, progress, studyFixture } from '../../../../tests/study-reflection-fixture'
import { renderWithRouter } from '../../../../tests/router'
import { TodayScreen } from './today-screen'

const mock = vi.hoisted(() => ({ db: null as unknown }))
vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => mock.db }))

beforeEach(() => clearReadCache())
describe('TodayScreen live SQLite reflection', () => {
  it('updates due, new, progress, streak and latest activity after study', async () => {
    const { db, cards } = await studyFixture()
    mock.db = db
    await progress(db, cards[0]!, 1, true)
    const { container } = await renderWithRouter(<TodayScreen />)
    const panel = await screen.findByRole('complementary', { name: 'Tiến độ hôm nay' })
    await waitFor(() => expect(container).toHaveTextContent('1 thẻ đến hạn'))
    expect(container).toHaveTextContent('2 thẻ mới')
    expect(within(screen.getByRole('region', { name: 'Đến hạn ôn' })).getByText('Bộ kiểm thử')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Thẻ mới' })).getByText('Bộ kiểm thử')).toBeInTheDocument()
    expect(panel).toHaveTextContent('0 trên 1 thẻ')
    await act(async () => {
      await progress(db, cards[0]!, 100)
      await answer(db, cards[0]!, 'repeat')
    })
    await waitFor(() => expect(panel).toHaveTextContent('1 trên 1 thẻ'))
    expect(within(panel).getByText(/Đã học 01:00 · 1 thẻ/)).toBeInTheDocument()
    expect(panel).toHaveTextContent('1 ngày')
    await act(async () => {
      await progress(db, cards[1]!, 1)
      await answer(db, cards[1]!, 'learn')
    })
    await waitFor(() => expect(panel).toHaveTextContent('2 trên 2 thẻ'))
    expect(container).toHaveTextContent('1 thẻ mới')
    expect(container).not.toHaveTextContent('1 thẻ đến hạn')
  })
})


