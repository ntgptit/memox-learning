import { DownloadIcon, PlusIcon } from 'lucide-react'

import { buttonVariants } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { AppLink } from '@/shared/ui'

import { DeckAreaTabs } from './deck-area-tabs'

export function DeckHubHead() {
  const t = useT()
  const icon = buttonVariants({ variant: 'quiet', size: 'icon', className: 'md:hidden' })
  const worded = buttonVariants({ variant: 'outline', className: 'max-md:hidden' })
  return (
    <header data-part="ph" className="flex flex-wrap items-center gap-x-4 gap-y-3 md:gap-x-6">
      <h1 data-part="ph/h1" className="type-display text-foreground max-md:sr-only">
        {t('deck.home.title')}
      </h1>
      <DeckAreaTabs current="mine" />
      <div data-part="ph/cl" className="ml-auto flex items-center gap-1 md:gap-2">
        <AppLink to="/decks/import" aria-label={t('deck.home.importShort')} className={icon}>
          <DownloadIcon aria-hidden="true" />
        </AppLink>
        <AppLink to="/decks/new" aria-label={t('deck.home.createShort')} className={icon}>
          <PlusIcon aria-hidden="true" />
        </AppLink>
        <AppLink data-part="ph/cl/btn-2" to="/decks/import" className={worded}>
          <DownloadIcon data-icon="inline-start" aria-hidden="true" />
          {t('deck.home.importShort')}
        </AppLink>
        <AppLink data-part="ph/cl/btn-3" to="/decks/new" className={worded}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          {t('deck.home.createShort')}
        </AppLink>
      </div>
    </header>
  )
}
