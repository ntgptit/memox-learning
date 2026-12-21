import {
  BarChart3Icon,
  BellIcon,
  CalendarCheck2Icon,
  CalendarDaysIcon,
  ChevronRightIcon,
  ClipboardListIcon,
  CloudCheckIcon,
  GlobeIcon,
  HelpCircleIcon,
  SearchIcon,
  ShieldIcon,
  SlidersHorizontalIcon,
  UsersIcon,
  type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'

import { buttonVariants } from '@/components/ui/button'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import {
  AppLink,
  ProfileHeader,
  SettingsRowEnd,
  SettingsRowIcon,
  SettingsRowItem,
  SettingsRowText,
  settingsRowLinkClassName,
  type SettingsTileTone,
} from '@/shared/ui'
import type { SyncStatus } from '@/shared/ui/app/sync-status'

type MeLink = '/stats' | '/stats/streak' | '/classes' | '/notifications' | '/search' | '/teach/classes' | '/teach/exams' | '/settings' | '/help' | '/admin'

interface MeRow {
  to: MeLink | { group: 'appearance' }
  icon: LucideIcon
  tone: SettingsTileTone
  title: string
  description: string
  dot?: boolean
}

const ROLE_PILL = 'inline-flex items-center rounded-full border border-border bg-card px-3 py-1 text-foreground type-meta'

const SYNC_LABEL: Readonly<Record<SyncStatus, MessageId>> = {
  synced: 'sync.synced',
  syncing: 'sync.syncing',
  offline: 'sync.offline',
  localOnly: 'sync.localOnly',
  error: 'sync.error',
}

function Section({
  id,
  label,
  part,
  rows,
  className,
}: {
  id: string
  label: string
  part: string
  rows: readonly MeRow[]
  className?: string
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn('flex flex-col overflow-hidden rounded-4xl border border-border bg-surface-raised shadow-card-rest', className)}
    >
      <div className="border-b border-border px-4 py-4 md:px-5">
        <h2 id={id} data-part={part === 'settings-group' ? 'sgl' : part.replace('settings-group', 'sgl')} className="type-heading text-foreground">
          {label}
        </h2>
      </div>
      <ul data-slot="settings-group" data-part={part} className="flex flex-col divide-y divide-border">
        {rows.map((row, index) => (
          <SettingsRowItem key={typeof row.to === 'string' ? row.to : row.to.group}>
            <AppLink
              {...(typeof row.to === 'string' ? { to: row.to } : { to: '/settings/$group', params: row.to })}
              data-part={`${part}/${index === 0 ? 'row' : `row-${index + 1}`}`}
              className={settingsRowLinkClassName('motion-safe:transition-colors')}
            >
              <SettingsRowIcon icon={row.icon} tone={row.tone} />
              <SettingsRowText title={row.title} description={row.description} />
              {row.dot ? (
                <SettingsRowEnd>
                  <span aria-hidden="true" className="size-2.5 rounded-full bg-primary" />
                  <ChevronRightIcon aria-hidden="true" className="size-5 text-link" />
                </SettingsRowEnd>
              ) : (
                <SettingsRowEnd />
              )}
            </AppLink>
          </SettingsRowItem>
        ))}
      </ul>
    </section>
  )
}

export interface MeViewProps {
  name: string
  email: string | null
  initial: string
  pictureUrl: string | null
  streakLine: string
  streakTrayLine?: string
  notificationsLine: string
  languageLine: string
  dueCount?: number
  syncStatus?: SyncStatus
  canTeach: boolean
  isAdmin: boolean
  supportUnread?: boolean
  signOut: ReactNode
}

export function MeView(props: MeViewProps) {
  const t = useT()
  const showSyncState = props.syncStatus === 'syncing' || props.syncStatus === 'offline' || props.syncStatus === 'error'
  const thirdTileLabel = showSyncState ? t('nav.me.syncTitle') : t('nav.notifications')
  const thirdTileValue = showSyncState && props.syncStatus !== undefined ? t(SYNC_LABEL[props.syncStatus]) : props.notificationsLine
  const streakTrayValue = props.streakTrayLine ?? props.streakLine
  const study: MeRow[] = [
    { to: '/stats', icon: BarChart3Icon, tone: 'vocab', title: t('nav.area.progress'), description: t('nav.hint.progress') },
    { to: '/stats/streak', icon: CalendarDaysIcon, tone: 'progress', title: t('nav.streak'), description: props.streakLine },
    { to: '/classes', icon: UsersIcon, tone: 'class', title: t('nav.area.classes'), description: t('nav.hint.myClasses') },
    { to: '/notifications', icon: BellIcon, tone: 'story', title: t('nav.notifications'), description: props.notificationsLine },
    { to: '/search', icon: SearchIcon, tone: 'gray', title: t('nav.me.searchCards'), description: t('nav.hint.search') },
  ]
  const teach: MeRow[] = [
    { to: '/teach/classes', icon: UsersIcon, tone: 'class', title: t('nav.teach'), description: t('nav.hint.classes') },
    { to: '/teach/exams', icon: ClipboardListIcon, tone: 'exam', title: t('nav.myExams'), description: t('nav.hint.myExams') },
  ]
  const app: MeRow[] = [
    { to: '/settings', icon: SlidersHorizontalIcon, tone: 'gray', title: t('nav.settings'), description: t('nav.hint.settings') },
    { to: '/help', icon: HelpCircleIcon, tone: 'gray', title: t('nav.help'), description: props.supportUnread ? t('support.entry.unread') : t('nav.hint.help'), dot: props.supportUnread === true },
    { to: { group: 'appearance' }, icon: GlobeIcon, tone: 'gray', title: t('settings.appearance.language'), description: props.languageLine },
    ...(props.isAdmin ? [{ to: '/admin' as const, icon: ShieldIcon, tone: 'gray' as const, title: t('nav.adminSite'), description: t('nav.hint.admin') }] : []),
  ]
  return (
    <div className="relative isolate flex flex-1 flex-col bg-surface-tint pb-12 md:pb-16">
      <div className="relative mx-auto w-full max-w-312 md:px-6 md:pt-4">
        <section
          data-part="band"
          className="dark scheme-stage overflow-x-clip rounded-b-4xl bg-stage px-4 pt-4 pb-8 text-foreground shadow-paper-lift md:rounded-4xl md:px-10 md:pt-8 md:pb-14"
        >
          <div className="flex flex-col gap-3">
            <ProfileHeader
              data-part="prof"
              name={props.name}
              email={props.email}
              initial={props.initial}
              pictureUrl={props.pictureUrl}
              action={
                <AppLink to="/settings/$group" params={{ group: 'account' }} className={buttonVariants({ variant: 'outline', className: 'hidden md:inline-flex' })}>
                  {t('account.profile.open')}
                </AppLink>
              }
            />
            <div className="flex flex-wrap items-center gap-2">
              <span className={ROLE_PILL}>{t('nav.me.role.learner')}</span>
              {props.canTeach ? <span className={ROLE_PILL}>{t('nav.me.role.teacher')}</span> : null}
              {props.isAdmin ? <span className={ROLE_PILL}>{t('nav.me.role.admin')}</span> : null}
            </div>
            <p className="max-w-3xl text-pretty text-muted-foreground type-meta">{t('nav.me.subtitle')}</p>
          </div>
        </section>
        <section
          aria-label={t('nav.me.statusLabel')}
          className="relative mx-4 -mt-6 rounded-4xl border border-border bg-surface-raised p-4 shadow-popover-elevated md:mx-10 md:-mt-10 md:p-5"
        >
          <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
            <AppLink
              to="/study/today"
              className="flex min-h-14 min-w-0 items-center gap-3 rounded-2xl py-3 first:pt-0 motion-safe:transition-colors hover:bg-surface-tint md:px-4 md:py-1 md:first:pl-0"
            >
              <SettingsRowIcon icon={CalendarCheck2Icon} tone="vocab" />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="type-meta text-muted-foreground">{t('nav.me.todayTitle')}</span>
                <span className="text-pretty type-item text-foreground">{t('nav.me.todayDue', { count: props.dueCount ?? 0 })}</span>
              </span>
            </AppLink>
            <AppLink
              to="/stats/streak"
              className="flex min-h-14 min-w-0 items-center gap-3 rounded-2xl py-3 motion-safe:transition-colors hover:bg-surface-tint md:px-4 md:py-1"
            >
              <SettingsRowIcon icon={CalendarDaysIcon} tone="progress" />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="type-meta text-muted-foreground">{t('nav.streak')}</span>
                <span className="text-pretty type-item text-foreground">{streakTrayValue}</span>
              </span>
            </AppLink>
            <AppLink
              to="/notifications"
              className="flex min-h-14 min-w-0 items-center gap-3 rounded-2xl py-3 last:pb-0 motion-safe:transition-colors hover:bg-surface-tint md:px-4 md:py-1 md:last:pr-0"
            >
              <SettingsRowIcon icon={showSyncState ? CloudCheckIcon : BellIcon} tone="story" />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="type-meta text-muted-foreground">{thirdTileLabel}</span>
                <span className="text-pretty type-item text-foreground">{thirdTileValue}</span>
              </span>
            </AppLink>
          </div>
        </section>
      </div>
      <div className="mx-auto flex w-full max-w-312 flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
        <nav aria-label={t('nav.me.sections')} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Section id="me-study" label={t('nav.area.study')} part="settings-group" rows={study} />
          <Section id="me-app" label={t('nav.area.app')} part={props.canTeach ? 'settings-group-3' : 'settings-group-2'} rows={app} />
          {props.canTeach ? <Section id="me-teach" label={t('nav.area.teach')} part="settings-group-2" rows={teach} className="lg:col-span-2" /> : null}
        </nav>
        <div>{props.signOut}</div>
      </div>
    </div>
  )
}
