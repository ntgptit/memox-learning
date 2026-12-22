import { BookMarkedIcon, BookOpenIcon, ChevronRightIcon, ClipboardListIcon, LibraryBigIcon, type LucideIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Badge } from '@/components/ui/badge'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { AppLink, SectionSurface } from '@/shared/ui'

import type { DashboardRecentItem, DashboardRecentKind } from '../data/dashboard-reader'

const KIND_ICON: Readonly<Record<DashboardRecentKind, LucideIcon>> = {
  exam: ClipboardListIcon,
  ebook: LibraryBigIcon,
  curatedDeck: BookMarkedIcon,
  story: BookOpenIcon,
}

const KIND_LABEL: Readonly<Record<DashboardRecentKind, MessageId>> = {
  exam: 'admin.dash.recentKind.exam',
  ebook: 'admin.dash.recentKind.ebook',
  curatedDeck: 'admin.dash.recentKind.curatedDeck',
  story: 'admin.dash.recentKind.story',
}

const STATUS_LABEL: Readonly<Record<string, MessageId>> = {
  draft: 'admin.dash.recentStatus.draft',
  published: 'admin.dash.recentStatus.published',
  live: 'admin.dash.recentStatus.live',
  review: 'admin.dash.recentStatus.review',
  in_review: 'admin.dash.recentStatus.review',
  archived: 'admin.dash.recentStatus.archived',
  unpublished: 'admin.dash.recentStatus.unpublished',
  hidden: 'admin.dash.recentStatus.hidden',
  deleted: 'admin.dash.recentStatus.deleted',
}

const STUDIO_SHORTCUTS: readonly { to: string; label: MessageId; icon: LucideIcon }[] = [
  { to: '/admin/exams', label: 'admin.nav.exams', icon: ClipboardListIcon },
  { to: '/admin/ebooks', label: 'admin.nav.ebooks', icon: LibraryBigIcon },
  { to: '/admin/content/decks', label: 'admin.nav.curated', icon: BookMarkedIcon },
  { to: '/admin/stories', label: 'admin.nav.stories', icon: BookOpenIcon },
]

function targetOf(item: DashboardRecentItem): { to: string; params: Record<string, string> } {
  if (item.kind === 'exam') return { to: '/admin/exams/$examId', params: { examId: item.id } }
  if (item.kind === 'ebook') return { to: '/admin/ebooks/$ebookId', params: { ebookId: item.id } }
  if (item.kind === 'curatedDeck') return { to: '/admin/content/decks/$deckId', params: { deckId: item.id } }
  return { to: '/admin/stories/$storyId', params: { storyId: item.id } }
}

export function DashboardRecentPanel({ items }: { items: readonly DashboardRecentItem[] }) {
  const t = useT()
  const { formatDate } = useIntl()

  return (
    <SectionSurface as="section" aria-labelledby="dash-recent" className="h-full">
      <div className="flex h-full min-w-0 flex-col gap-3">
        <h2 id="dash-recent" className="type-item text-foreground large-type:max-sm:type-label">
        {t('admin.dash.recentTitle')}
      </h2>
      {items.length === 0 ? (
        <div className="flex flex-1 flex-col justify-between gap-4">
          <p className="type-meta text-muted-foreground">{t('admin.dash.recentEmpty')}</p>
          <ul className="flex flex-col divide-y divide-border">
            {STUDIO_SHORTCUTS.map((item) => {
              const Icon = item.icon
              return (
                <li key={item.to}>
                  <AppLink to={item.to} className="flex min-h-11 items-center gap-3 rounded-lg px-2 py-2.5 type-label text-foreground hover:bg-secondary/60">
                    <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">{t(item.label)}</span>
                    <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-link" />
                  </AppLink>
                </li>
              )
            })}
          </ul>
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {items.map((item) => {
            const Icon = KIND_ICON[item.kind]
            const target = targetOf(item)
            const dateText = formatDate(item.updatedAt, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })
            const statusKey = STATUS_LABEL[item.status]
            return (
              <li key={`${item.kind}:${item.id}`} className="min-w-0">
                <AppLink to={target.to} params={target.params} className="flex min-h-11 items-start gap-3 rounded-lg px-2 py-2.5 hover:bg-secondary/60">
                  <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span data-free-name="" className="text-pretty break-words type-label text-foreground">
                      {item.title}
                    </span>
                    <span className="flex flex-wrap items-center gap-2 type-meta text-muted-foreground tabular-nums">
                      <span>
                        {t(KIND_LABEL[item.kind])} · {dateText}
                      </span>
                      {item.status !== '' ? (
                        <Badge variant={item.status === 'published' || item.status === 'live' ? 'success' : 'secondary'}>
                          {statusKey !== undefined ? t(statusKey) : item.status}
                        </Badge>
                      ) : null}
                    </span>
                  </span>
                  <ChevronRightIcon aria-hidden="true" className="mt-1 size-4 shrink-0 text-link" />
                </AppLink>
              </li>
            )
          })}
        </ul>
      )}
      </div>
    </SectionSurface>
  )
}
