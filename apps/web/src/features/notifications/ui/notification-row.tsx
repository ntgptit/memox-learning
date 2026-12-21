import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'

import { CategoryTile } from './category-tile'

export interface NotificationRowModel {
  id: string
  category: string
  title: string
  when: string
  unread: boolean
  waiting: boolean
}

export function NotificationRow({ row, part, onOpen }: { row: NotificationRowModel; part: string; onOpen: () => void }) {
  const t = useT()
  return (
    <li className={cn('flex motion-safe:transition-colors', row.unread ? 'bg-muted/70' : undefined)}>
      <Button variant="row" size="row" data-part={part} className="min-w-0 px-4 md:px-5" onClick={onOpen}>
        <CategoryTile category={row.category} className="self-start" />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className={cn('type-item wrap-anywhere', row.unread ? 'text-foreground' : 'text-muted-foreground')}>
            {row.title}
            {row.unread ? <span className="sr-only type-meta">{`, ${t('notification.status.unread')}`}</span> : null}
          </span>
          <span className="flex flex-wrap items-center gap-2">
            {row.waiting ? <Badge variant="accent">{t('notification.status.waiting')}</Badge> : null}
            <span className="type-meta text-muted-foreground">{row.when}</span>
          </span>
        </span>
        {row.unread ? <span aria-hidden="true" className="size-2.5 shrink-0 self-center rounded-full bg-primary" /> : null}
      </Button>
    </li>
  )
}
