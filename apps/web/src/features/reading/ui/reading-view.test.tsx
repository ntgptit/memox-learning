import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import type { ReadingModel } from '../screens/reading-model'

import { ReadingView } from './reading-view'

async function renderView(books: NonNullable<ReadingModel['books']>['status'], stage: ReadingModel['stage'], onRetry = vi.fn()) {
  const model: ReadingModel = {
    stage,
    tab: 'discover',
    kind: null,
    level: null,
    levels: [],
    books: { status: books, shelves: [] },
    stories: { status: 'ready', items: [] },
    notice: null,
  }
  const root = createRootRoute()
  const read = createRoute({
    getParentRoute: () => root,
    path: '/read',
    component: () => (
      <ReadingView
        model={model}
        search={{}}
        storyFilter={{ query: '', languageId: null, tagId: null, learnableOnly: false }}
        storyFacets={null}
        bookCovers={{}}
        onSearchChange={vi.fn()}
        onRetryBooks={onRetry}
        onRetryStories={onRetry}
      />
    ),
  })
  const router = createRouter({ routeTree: root.addChildren([read]), history: createMemoryHistory({ initialEntries: ['/read'] }) })
  await router.load()
  return renderWithIntl(<RouterProvider router={router} />)
}

describe('ReadingView (ST-C-READ-LOADING)', () => {
  it('stays busy until both books and stories have loaded', async () => {
    const waiting = await renderView('loading', { kind: 'loading' })
    expect(waiting.container.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(waiting.getByRole('status')).toBeInTheDocument()
    waiting.unmount()

    const ready = await renderView('ready', { kind: 'allRead' })
    expect(ready.container.querySelector('[aria-busy="true"]')).toBeNull()
  })
})

describe('ReadingView dark block', () => {
  it.each([
    ['loading', { kind: 'loading' }, 0],
    ['error', { kind: 'error' }, 1],
    ['ready', { kind: 'empty' }, 1],
    ['ready', { kind: 'libraryEmpty' }, 1],
    ['ready', { kind: 'noLesson' }, 1],
    ['ready', { kind: 'allRead' }, 0],
  ] as const)('has one block before the tabs and at most one filled button: %s %o', async (books, stage, buttons) => {
    const { container } = await renderView(books, stage)
    const band = container.querySelectorAll('[data-part="band"]')
    expect(band).toHaveLength(1)
    expect(band[0]).toHaveClass('dark', 'bg-stage')
    expect(container.querySelectorAll('[data-primary-action]')).toHaveLength(buttons)
    const tabs = container.querySelector('[data-part="ph/seg"]')
    if (stage.kind === 'empty') expect(tabs).toBeNull()
    else expect(band[0]!.compareDocumentPosition(tabs!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('tries both parts again from the block and does not repeat the error below (ACT-C-READ-RETRY)', async () => {
    const onRetry = vi.fn()
    const view = await renderView('error', { kind: 'error' }, onRetry)
    expect(view.getAllByRole('alert')).toHaveLength(1)
    await userEvent.click(view.getByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalledTimes(2)
  })
})
