import { ChevronRightIcon, DownloadIcon, LibraryBigIcon, type LucideIcon } from 'lucide-react'
import { useId } from 'react'

import { useT } from '@/shared/hooks/use-t'
import { AppLink, ROW_LIST } from '@/shared/ui'

function StartWay({ to, icon: Icon, title, detail }: { to: '/curated' | '/decks/import'; icon: LucideIcon; title: string; detail: string }) {
  const id = useId()
  return (
    <li className="min-w-0">
      <AppLink to={to} aria-labelledby={`${id}-title`} aria-describedby={`${id}-detail`} className="flex min-h-20 min-w-0 items-center gap-4 rounded-2xl py-3">
        <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-2xl bg-muted text-muted-foreground">
          <Icon className="size-6" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span id={`${id}-title`} className="type-item text-foreground">
            {title}
          </span>
          <span id={`${id}-detail`} className="type-meta text-muted-foreground">
            {detail}
          </span>
        </span>
        <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
      </AppLink>
    </li>
  )
}

export function DeckStartWays() {
  const t = useT()
  const id = useId()
  return (
    <section aria-labelledby={id} data-part="ways" className="flex min-w-0 flex-col gap-4">
      <h2 id={id} className="type-heading text-foreground">
        {t('deck.list.otherWays')}
      </h2>
      <ul aria-labelledby={id} className={ROW_LIST}>
        <StartWay to="/curated" icon={LibraryBigIcon} title={t('curated.title')} detail={t('curated.description')} />
        <StartWay to="/decks/import" icon={DownloadIcon} title={t('deck.home.importShort')} detail={t('import.intro')} />
      </ul>
    </section>
  )
}
