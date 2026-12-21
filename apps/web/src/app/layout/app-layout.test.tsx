import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../tests/render'
import { routeTree } from '../routeTree.gen'

import { AppLayout } from './app-layout'

const auth = vi.hoisted(() => ({ state: { status: 'signedOut' } as { status: string; session?: unknown } }))
vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: auth.state }),
  useMyPermissions: () => ({ status: 'ready', permissions: [], fresh: true }),
}))
vi.mock('@/features/classes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/classes')>()),
  useTeachingAccess: () => ({ status: 'ready', canTeach: false, fresh: true }),
}))
vi.mock('../providers/sync-context', () => ({
  useAppSync: () => ({ state: { status: 'idle' }, pendingChangeCount: async () => 0, signOut: async () => {} }),
}))
vi.mock('@/features/home/screens/home-screen', async () => {
  await new Promise((resolve) => setTimeout(resolve, 1100))
  return { HomeScreen: () => null }
})
const background = vi.hoisted(() => ({ appTime: vi.fn(), storySync: vi.fn(), reminders: vi.fn(), speechProblem: vi.fn() }))
vi.mock('@/features/stats', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/stats')>()),
  useAppTime: (_database: unknown, ownerId: string | null) => background.appTime(ownerId),
}))
vi.mock('@/features/stories', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/stories')>()),
  useStoryLibrarySync: () => background.storySync(),
}))
vi.mock('../shell/review-reminders', () => ({ ReviewReminders: () => (background.reminders(), null) }))
vi.mock('../shell/speech-problem-dialog', () => ({ SpeechProblemDialog: () => (background.speechProblem(), null) }))
const SIGNED_IN = { status: 'signedIn', session: { user: { id: 'learner-1', email: 'hoa@example.com' } } }

function routerAt(path: string) {
  const root = createRootRoute()
  const site = createRoute({ getParentRoute: () => root, id: 'site', component: AppLayout })
  const page = createRoute({ getParentRoute: () => site, path: '/decks', component: () => <p>decks page</p> })
  const login = createRoute({ getParentRoute: () => root, path: '/login', component: () => <p>login page</p> })
  const history = createMemoryHistory({ initialEntries: [path] })
  return { history, router: createRouter({ routeTree: root.addChildren([site.addChildren([page]), login]), history }) }
}

describe('AppLayout', () => {
  beforeEach(() => {
    auth.state = { status: 'signedOut' }
    for (const mounted of Object.values(background)) mounted.mockClear()
  })

  it('guards every page of the learner site in the real route tree', async () => {
    const history = createMemoryHistory({ initialEntries: ['/study'] })
    const router = createRouter({ routeTree, history })
    await router.load()
    renderWithIntl(<RouterProvider router={router} />)
    await waitFor(() => expect(history.location.pathname).toBe('/login'))
    expect(history.location.search).toBe('?next=%2Fstudy')
  })

  it('sends a signed-out learner to the sign-in page with the page to come back to', async () => {
    const { history, router } = routerAt('/decks')
    renderWithIntl(<RouterProvider router={router} />)
    expect(await screen.findByText('login page')).toBeInTheDocument()
    await waitFor(() => expect(history.location.search).toBe('?next=%2Fdecks'))
    expect(screen.queryByText('decks page')).not.toBeInTheDocument()
  })

  it('shows the page to a signed-in learner', async () => {
    auth.state = SIGNED_IN
    renderWithIntl(<RouterProvider router={routerAt('/decks').router} />)
    expect(await screen.findByText('decks page')).toBeInTheDocument()
    expect(screen.getByRole('main')).toContainElement(screen.getByText('decks page'))
    expect(screen.getAllByRole('navigation', { name: 'Điều hướng chính' }).length).toBeGreaterThan(0)
  })

  it('runs app time, offline stories, review reminders and the speech problem dialog behind a signed-in page (defect background-shell-components-lost-in-rewrite)', async () => {
    auth.state = SIGNED_IN
    renderWithIntl(<RouterProvider router={routerAt('/decks').router} />)
    expect(await screen.findByText('decks page')).toBeInTheDocument()
    expect(background.appTime).toHaveBeenCalledWith('learner-1')
    expect(background.storySync).toHaveBeenCalled()
    expect(background.reminders).toHaveBeenCalled()
    expect(background.speechProblem).toHaveBeenCalled()
  })

  it('runs none of them for a signed-out visitor', async () => {
    renderWithIntl(<RouterProvider router={routerAt('/decks').router} />)
    expect(await screen.findByText('login page')).toBeInTheDocument()
    for (const mounted of Object.values(background)) expect(mounted).not.toHaveBeenCalled()
  })
})
