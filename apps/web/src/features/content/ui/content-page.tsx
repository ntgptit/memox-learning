import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { AdminPageHeader, AdminPageShell } from '@/shared/ui'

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
    <AdminPageShell measure={measure} density={density}>
      <AdminPageHeader
        title={t(`admin.nav.${NAV_PAGE[page]}`)}
        subtitle={t(`admin.content.subtitle.${page}`)}
        actions={action}
      />
      {children}
    </AdminPageShell>
  )
}

export function ArchivedBadge({ archived }: { archived: boolean }) {
  const t = useT()
  return archived ? <Badge variant="secondary">{t('admin.content.archivedBadge')}</Badge> : null
}
