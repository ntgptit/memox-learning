import { act, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearReadCache } from '@/shared/hooks/use-live-read'
import { activity, progress, startSession, studyFixture } from '../../../../tests/study-reflection-fixture'
import { renderWithRouter } from '../../../../tests/router'
import { HomeScreen } from './home-screen'

const mock = vi.hoisted(() => ({ db: null as unknown }))
vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => mock.db }))
vi.mock('@/features/auth', async (load) => ({ ...await load<typeof import('@/features/auth')>(), useAuth: () => ({ state: { status: 'signedIn', session: { user: { user_metadata: {}, email: 'test@example.test' } } } }) }))
vi.mock('@/features/exams', async (load) => ({ ...await load<typeof import('@/features/exams')>(), useExamHomeSummary: () => ({ status: 'ready', summary: { running: null, openExamCount: 0, closedAttemptCount: 0 } }), useExamHomeSamples: () => [] }))
vi.mock('@/features/classes', async (load) => ({ ...await load<typeof import('@/features/classes')>(), useMyClasses: () => ({ state: { status: 'ready', value: [] } }), useMyAssignments: () => ({ state: { status: 'ready', value: [] } }) }))
vi.mock('@/features/curated', async (load) => ({ ...await load<typeof import('@/features/curated')>(), listLibrary: async () => [] }))
beforeEach(() => clearReadCache())

describe('HomeScreen live SQLite reflection', () => {
  it('prioritizes resume and review and updates daily and deck progress', async () => {
    const { db, cards, deck } = await studyFixture()
    mock.db = db
    const { container } = await renderWithRouter(<HomeScreen />)
    await screen.findByText('Học 3 thẻ mới trong 1 bộ')
    expect(container).toHaveTextContent('Bộ thẻ đang học')
    expect(container.querySelector('[data-part="sec"]')).toHaveTextContent('0%')
    const session = await act(async () => startSession(db, deck, cards))
    await screen.findByText('Tiếp tục học mới: Bộ kiểm thử')
    await act(async () => progress(db, cards[0]!, 1, true))
    await waitFor(() => expect(container.querySelector('[data-at="current"]')).toHaveTextContent('Tiếp tục học mới: Bộ kiểm thử'))
    await act(async () => {
      await db.execute('UPDATE study_sessions SET status = ? WHERE id = ?', ['completed', session.id])
    })
    await screen.findByText('Ôn tập 1 thẻ trong 1 bộ')
    expect(screen.getByRole('link', { name: 'Ôn tập ngay' })).toBeInTheDocument()
    await act(async () => {
      await progress(db, cards[0]!, 100)
      await progress(db, cards[1]!, 1)
      await activity(db, cards)
    })
    await waitFor(() => expect(container.querySelector('[data-part="band/toprow/pill"]')).toHaveTextContent('3 trên 3 thẻ'))
    expect(container.querySelector('[data-part="tray/streak"]')).toHaveTextContent('1 ngày')
    expect(container.querySelector('[data-part="sec"]')).toHaveTextContent('33%')
  })
})


