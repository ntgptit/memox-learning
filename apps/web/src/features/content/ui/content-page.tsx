import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { adminPageVariants } from '@/shared/ui'

export type ContentPageId = 'decks' | 'tags' | 'sources' | 'media'

const NAV_PAGE = { decks: 'curated', tags: 'tags', sources: 'sources', media: 'media' } as const

export function ContentPage({
  page,
  action,
  measure = 'standard',
  density = 'standard',
  children,
}: {
  page: ContentPageId
  action?: ReactNode
  measure?: 'standard' | 'wide'
  density?: 'standard' | 'compact'
  children: ReactNode
}) {
  const t = useT()
  return (
    <div className={adminPageVariants({ measure, density })}>
      <header data-part="ph" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-balance type-title text-foreground max-md:sr-only">{t(`admin.nav.${NAV_PAGE[page]}`)}</h1>
          <p className="text-pretty type-meta text-muted-foreground">{t(`admin.content.subtitle.${page}`)}</p>
        </div>
        {action}
      </header>
      {children}
    </div>
  )
}

export function ArchivedBadge({ archived }: { archived: boolean }) {
  const t = useT()
  return archived ? <Badge variant="secondary">{t('admin.content.archivedBadge')}</Badge> : null
}
