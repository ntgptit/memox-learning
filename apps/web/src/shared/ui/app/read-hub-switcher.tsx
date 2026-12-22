import { BookOpenIcon, LibraryBigIcon } from 'lucide-react'

import { cn } from '@/shared/lib/utils'

import { AppLink } from '../app-link'

export interface ReadHubSwitcherProps {
  active: 'ebooks' | 'stories'
  booksLabel: string
  storiesLabel: string
  navLabel: string
  className?: string
}

const ITEM_BASE =
  'relative inline-flex h-full min-w-0 items-center justify-center gap-1.5 rounded-full px-3 type-label motion-safe:transition-colors before:absolute before:-inset-y-1 before:inset-x-0'

export function ReadHubSwitcher({ active, booksLabel, storiesLabel, navLabel, className }: ReadHubSwitcherProps) {
  return (
    <div data-slot="read-hub-switcher" className={cn('px-4 pt-3 pb-2 md:hidden', className)}>
      <nav aria-label={navLabel} className="grid h-11 grid-cols-2 items-stretch gap-1 rounded-full bg-chip p-1 inset-shadow-groove">
        <AppLink
          to="/ebooks"
          aria-current={active === 'ebooks' ? 'page' : undefined}
          className={cn(ITEM_BASE, active === 'ebooks' ? 'bg-segment-on text-foreground shadow-segment-on' : 'text-muted-foreground hover:text-foreground')}
        >
          <LibraryBigIcon aria-hidden="true" className="size-4 shrink-0" />
          <span className="truncate">{booksLabel}</span>
        </AppLink>
        <AppLink
          to="/stories"
          aria-current={active === 'stories' ? 'page' : undefined}
          className={cn(ITEM_BASE, active === 'stories' ? 'bg-segment-on text-foreground shadow-segment-on' : 'text-muted-foreground hover:text-foreground')}
        >
          <BookOpenIcon aria-hidden="true" className="size-4 shrink-0" />
          <span className="truncate">{storiesLabel}</span>
        </AppLink>
      </nav>
    </div>
  )
}
