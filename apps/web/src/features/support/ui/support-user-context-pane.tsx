import { AlertCircleIcon, ChevronRightIcon, RotateCcwIcon, ShieldAlertIcon, SmartphoneIcon, UserIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { AppLink } from '@/shared/ui'

import type { SupportUserContext } from '../hooks/use-support-user-context'

const ROLE_LABEL: Readonly<Record<string, MessageId>> = {
  super_admin: 'admin.users.roles.super_admin',
  admin: 'admin.users.roles.admin',
  editor: 'admin.users.roles.editor',
  teacher: 'admin.users.roles.teacher',
}

const LOG_LEVEL_LABEL: Readonly<Record<string, MessageId>> = {
  error: 'admin.logs.level.error',
  warn: 'admin.logs.level.warn',
  info: 'admin.logs.level.info',
}

export interface SupportUserContextPaneProps {
  userId: string | null
  context: SupportUserContext
}

export function SupportUserContextPane({ userId, context }: SupportUserContextPaneProps) {
  const t = useT()
  const { formatDate, formatNumber } = useIntl()
  const { profile, logs, reload } = context

  if (userId === null) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-5 text-center">
        <p className="text-pretty type-meta text-muted-foreground">{t('support.admin.context.empty')}</p>
      </div>
    )
  }

  return (
    <div className="flex min-w-0 flex-col divide-y divide-border">
      <section aria-labelledby="support-context-profile" className="flex flex-col gap-4 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 id="support-context-profile" className="inline-flex items-center gap-1.5 type-label text-foreground">
            <UserIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            {t('support.admin.context.profile')}
          </h3>
          <Button type="button" variant="quiet" size="icon-sm" aria-label={t('support.admin.retry')} onClick={reload}>
            <RotateCcwIcon aria-hidden="true" />
          </Button>
        </div>

        {profile.status === 'loading' || profile.status === 'idle' ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-6 w-24" />
          </div>
        ) : profile.status === 'denied' ? (
          <p className="inline-flex items-start gap-2 type-meta text-muted-foreground">
            <ShieldAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{t('support.admin.context.denied')}</span>
          </p>
        ) : profile.status === 'error' ? (
          <p className="type-meta text-destructive">{t('support.admin.context.loadFailed')}</p>
        ) : profile.value === null ? null : (
          <div className="flex flex-col gap-2.5">
            <div className="flex min-w-0 flex-col gap-0.5">
              {profile.value.displayName ? (
                <p data-free-name="" className="truncate type-item text-foreground">
                  {profile.value.displayName}
                </p>
              ) : null}
              <p className="break-all type-meta text-muted-foreground">{profile.value.email}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant={profile.value.status === 'active' ? 'success' : 'destructive'}>
                {t(profile.value.status === 'active' ? 'support.admin.context.active' : 'support.admin.context.deactivated')}
              </Badge>
              {profile.value.roles.map((role) => {
                const roleKey = ROLE_LABEL[role]
                return (
                  <Badge key={role} variant="secondary">
                    {roleKey !== undefined ? t(roleKey) : role}
                  </Badge>
                )
              })}
            </div>
            <dl className="grid grid-cols-3 gap-2 border-y border-border py-2.5">
              <div className="flex min-w-0 flex-col gap-0.5">
                <dt className="truncate type-meta text-muted-foreground">{t('support.admin.context.decks')}</dt>
                <dd className="type-item text-foreground tabular-nums">{formatNumber(profile.value.deckCount)}</dd>
              </div>
              <div className="flex min-w-0 flex-col gap-0.5">
                <dt className="truncate type-meta text-muted-foreground">{t('support.admin.context.cards')}</dt>
                <dd className="type-item text-foreground tabular-nums">{formatNumber(profile.value.cardCount)}</dd>
              </div>
              <div className="flex min-w-0 flex-col gap-0.5">
                <dt className="truncate type-meta text-muted-foreground">{t('support.admin.context.sessions')}</dt>
                <dd className="type-item text-foreground tabular-nums">{formatNumber(profile.value.sessionCount)}</dd>
              </div>
            </dl>
            <p className="type-meta text-muted-foreground tabular-nums">
              {t('support.admin.context.lastSignIn')}:{' '}
              {profile.value.lastSignInAt === null
                ? t('support.admin.context.never')
                : formatDate(profile.value.lastSignInAt, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </p>
            <AppLink
              to="/admin/users/$userId"
              params={{ userId }}
              className={buttonVariants({ variant: 'link', size: 'sm', className: 'self-start px-0' })}
            >
              {t('support.admin.account')}
              <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
            </AppLink>
          </div>
        )}
      </section>

      <section aria-labelledby="support-context-logs" className="flex flex-col gap-4 p-4">
        <h3 id="support-context-logs" className="inline-flex items-center gap-1.5 type-label text-foreground">
          <SmartphoneIcon aria-hidden="true" className="size-4 text-muted-foreground" />
          {t('support.admin.context.logsTitle')}
        </h3>

        {logs.status === 'loading' || logs.status === 'idle' ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : logs.status === 'denied' ? (
          <p className="inline-flex items-start gap-2 type-meta text-muted-foreground">
            <ShieldAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{t('support.admin.context.denied')}</span>
          </p>
        ) : logs.status === 'error' ? (
          <p className="type-meta text-destructive">{t('support.admin.context.loadFailed')}</p>
        ) : logs.value.length === 0 ? (
          <p className="type-meta text-muted-foreground">{t('support.admin.context.logsEmpty')}</p>
        ) : (
          <ul className="divide-y divide-border">
            {logs.value.map((entry) => {
              const levelKey = LOG_LEVEL_LABEL[entry.level]
              return (
                <li key={entry.id} className="flex min-w-0 flex-col gap-1 py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={entry.level === 'error' ? 'destructive' : 'secondary'}>
                      {entry.level === 'error' ? <AlertCircleIcon aria-hidden="true" /> : null}
                      {levelKey !== undefined ? t(levelKey) : entry.level}
                    </Badge>
                    <span className="type-meta text-muted-foreground tabular-nums">
                      {formatDate(entry.receivedAt, { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric' })}
                    </span>
                  </div>
                  <p className="text-balance wrap-anywhere type-meta text-foreground">{entry.message}</p>
                  <p className="truncate type-meta text-muted-foreground">
                    {[entry.logger, entry.appVersion, entry.device].filter((part) => part !== null && part !== '').join(' · ')}
                  </p>
                </li>
              )
            })}
          </ul>
        )}

        <AppLink to="/admin/logs" search={{ owner: userId }} className={buttonVariants({ variant: 'link', size: 'sm', className: 'self-start px-0' })}>
          {t('support.admin.context.openLogs')}
          <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
        </AppLink>
      </section>
    </div>
  )
}
