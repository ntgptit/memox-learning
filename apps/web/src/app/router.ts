import { createRouter } from '@tanstack/react-router'

import type { MessageId } from '@/l10n/messages'

import { routeTree } from './routeTree.gen'
import { restoresScroll } from './routing/scroll-restoration'

export type NavPageId =
  | 'home'
  | 'decks'
  | 'library'
  | 'read'
  | 'stories'
  | 'ebooks'
  | 'import'
  | 'exams'
  | 'examHistory'
  | 'stats'
  | 'streak'
  | 'myClasses'
  | 'classes'
  | 'myExams'
  | 'notifications'
  | 'search'
  | 'settings'
  | 'help'
  | 'menu'

export const router = createRouter({
  routeTree,
  scrollRestoration: restoresScroll,
  defaultPreload: 'intent',
  search: { strict: true },
  defaultViewTransition: { types: ({ pathChanged }) => (pathChanged && !document.getElementById('launch') ? ['page'] : false) },
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
  interface HistoryState {
    chapterStartAt?: number
  }
  interface StaticDataRouteOption {
    immersive?: boolean
    focusFrame?: boolean
    form?: boolean
    nav?: NavPageId
    title?: MessageId
  }
}
