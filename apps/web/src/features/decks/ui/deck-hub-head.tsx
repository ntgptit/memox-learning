import { DownloadIcon, PlusIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useT } from '@/shared/hooks/use-t'
import { AppLink } from '@/shared/ui'

import { DeckAreaTabs } from './deck-area-tabs'

function AddMenu() {
  const t = useT()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="quiet" size="icon" aria-label={t('deck.home.addMenu')} />}>
        <PlusIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>
          <DropdownMenuItem render={<AppLink to="/decks/new" />}>
            <PlusIcon aria-hidden="true" />
            {t('deck.list.create')}
          </DropdownMenuItem>
          <DropdownMenuItem render={<AppLink to="/decks/import" />}>
            <DownloadIcon aria-hidden="true" />
            {t('deck.home.importShort')}
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function DeckHubBar({ current = 'mine', filters, showAdd = true }: { current?: 'mine' | 'curated'; filters?: ReactNode; showAdd?: boolean }) {
  return (
    <div data-part="ph" className="flex flex-wrap items-center gap-x-2 gap-y-3">
      <DeckAreaTabs current={current} />
      {filters !== undefined || showAdd ? (
        <div className="ml-auto flex items-center gap-1">
          {filters}
          {showAdd ? <AddMenu /> : null}
        </div>
      ) : null}
    </div>
  )
}

export function DeckHubHead({ current = 'mine' }: { current?: 'mine' | 'curated' }) {
  const t = useT()
  const worded = buttonVariants({ variant: 'outline' })
  return (
    <header data-part="ph" className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <h1 data-part="ph/h1" className="type-display text-foreground">
        {t('deck.home.title')}
      </h1>
      <DeckAreaTabs current={current} />
      {current === 'mine' ? (
        <div data-part="ph/cl" className="ml-auto flex items-center gap-2">
          <AppLink data-part="ph/cl/btn-2" to="/decks/import" className={worded}>
            <DownloadIcon data-icon="inline-start" aria-hidden="true" />
            {t('deck.home.importShort')}
          </AppLink>
          <AppLink data-part="ph/cl/btn-3" to="/decks/new" className={worded}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            {t('deck.home.createShort')}
          </AppLink>
        </div>
      ) : null}
    </header>
  )
}
