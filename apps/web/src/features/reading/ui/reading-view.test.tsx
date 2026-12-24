import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import type { ReadingModel } from '../screens/reading-model'

import { ReadingView } from './reading-view'

async function renderView(books: NonNullable<ReadingModel['books']>['status']) {
  const model: ReadingModel = {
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
        onRetryBooks={vi.fn()}
        onRetryStories={vi.fn()}
      />
    ),
  })
  const router = createRouter({ routeTree: root.addChildren([read]), history: createMemoryHistory({ initialEntries: ['/read'] }) })
  await router.load()
  return renderWithIntl(<RouterProvider router={router} />)
}

describe('ReadingView (ST-C-READ-LOADING)', () => {
  it('stays busy until both books and stories have loaded', async () => {
    const waiting = await renderView('loading')
    expect(waiting.container.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(waiting.getByRole('status')).toBeInTheDocument()
    waiting.unmount()

    const ready = await renderView('ready')
    expect(ready.container.querySelector('[aria-busy="true"]')).toBeNull()
  })
})
