import { ArrowLeftIcon, EllipsisIcon, PencilIcon, RotateCcwIcon, WifiOffIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { isLearningGoal } from '@/shared/lib/learning-goal'
import { AdminPageShell, AppLink, SectionSurface, sectionSurfaceClassName } from '@/shared/ui'

import type { AdminUserDetail } from '../data/user-admin'
import type { ManageBlock } from '../domain/user-filter'

import { AccountRoles, AccountStatusBadge } from './users-view'

export interface AccountActionRights {
  edit: boolean
  deactivate: boolean
  delete: boolean
  invite: boolean
}

export interface UserRoleRow {
  code: string
  name: string
  covered: boolean
}

export interface UserDetailViewProps {
  status: 'loading' | 'error' | 'offline' | 'notFound' | 'ready'
  user: AdminUserDetail | null
  blocked: ManageBlock | null
  rights: AccountActionRights
  busy: boolean
  onRetry: () => void
  onDeactivate: () => void
  onReactivate: () => void
  onDelete: () => void
  roleRows: readonly UserRoleRow[]
  roleNames: ReadonlyMap<string, string>
  onToggleRole: (role: string) => void
  onEditProfile: () => void
  onResetPassword: () => void
  coins?: ReactNode
  dialogs: ReactNode
}

const BLOCK_LABEL: Readonly<Record<ManageBlock, MessageId>> = {
  self: 'admin.users.blocked.self',
  superAdmin: 'admin.users.blocked.superAdmin',
  adminHolder: 'admin.users.blocked.adminHolder',
  stronger: 'admin.users.blocked.stronger',
}

function BackLink() {
  const t = useT()
  return (
    <AppLink to="/admin/users" className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'self-start' })}>
      <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
      {t('admin.users.backToList')}
    </AppLink>
  )
}

function ManageMenu({ user, blocked, rights, busy, onDeactivate, onReactivate, onDelete, onResetPassword }: Pick<UserDetailViewProps, 'blocked' | 'rights' | 'busy' | 'onDeactivate' | 'onReactivate' | 'onDelete' | 'onResetPassword'> & { user: AdminUserDetail }) {
  const t = useT()
  const locked = blocked !== null || busy
  const deactivated = user.status === 'deactivated'
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" />}>
        <EllipsisIcon data-icon="inline-start" aria-hidden="true" />
        {t('admin.users.manage')}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuGroup>
          <DropdownMenuItem render={<AppLink to="/admin/logs" search={{ owner: user.id }} />}>{t('admin.users.viewLogs')}</DropdownMenuItem>
          <DropdownMenuItem render={<AppLink to="/admin/support" search={{ u: user.id }} />}>{t('admin.users.message')}</DropdownMenuItem>
          {rights.invite ? (
            <DropdownMenuItem disabled={locked || deactivated} onClick={onResetPassword}>
              {t('admin.users.resetPassword.open')}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuGroup>
        {rights.deactivate || rights.delete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              {!rights.deactivate ? null : deactivated ? (
                <DropdownMenuItem disabled={locked} onClick={onReactivate}>
                  {t('admin.users.reactivate')}
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem disabled={locked} onClick={onDeactivate}>
                  {t('admin.users.deactivate.open')}
                </DropdownMenuItem>
              )}
              {rights.delete ? (
                <DropdownMenuItem variant="destructive" disabled={locked || !deactivated} onClick={onDelete}>
                  {t('admin.users.delete.open')}
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuGroup>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

interface Fact {
  label: string
  value: string
  freeName?: boolean
}

function Facts({ items, stacked = false }: { items: readonly Fact[]; stacked?: boolean }) {
  return (
    <dl className={cn('grid grid-cols-1 gap-x-8 gap-y-4', !stacked && 'sm:grid-cols-2', !stacked && items.length > 2 && 'xl:grid-cols-3')}>
      {items.map((item) => (
        <div key={item.label} className="flex min-w-0 flex-col gap-0.5 border-l-2 border-primary/30 pl-4">
          <dt className="text-pretty type-meta text-muted-foreground">{item.label}</dt>
          <dd data-free-name={item.freeName ? '' : undefined} className="text-balance break-words type-item text-foreground tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-4">
      <h2 id={id} className="text-balance type-heading text-foreground">
        {title}
      </h2>
      {children}
    </section>
  )
}

function RolesSection({ user, roleRows, roleNames, blocked, busy, onToggleRole }: Pick<UserDetailViewProps, 'roleRows' | 'roleNames' | 'blocked' | 'busy' | 'onToggleRole'> & { user: AdminUserDetail }) {
  const t = useT()
  const listed = new Set(roleRows.map((row) => row.code))
  return (
    <Section id="user-roles" title={t('admin.users.rolesHeading')}>
      <AccountRoles roles={user.roles.filter((role) => !listed.has(role))} isSuperAdmin={user.isSuperAdmin} names={roleNames} />
      <ul data-slot="section-surface" data-surface="raised" className={sectionSurfaceClassName({ density: 'flush', className: 'flex flex-col divide-y divide-border overflow-hidden' })}>
        {roleRows.map(({ code, name, covered }) => {
          const held = user.roles.includes(code)
          return (
            <li key={code} className={cn('flex min-w-0 items-center justify-between gap-4 px-4 py-3 md:px-5', held && 'bg-accent/25')}>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span data-free-name="" className="text-balance break-words type-item text-foreground">{name}</span>
                {held ? <span className="type-meta text-link">{t('admin.users.roleHeld')}</span> : null}
                {covered ? null : <span className="text-pretty type-meta text-muted-foreground">{t('admin.users.roleNotCovered')}</span>}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={blocked !== null || busy || !covered}
                onClick={() => onToggleRole(code)}
                aria-label={held ? t('admin.users.revokeRole', { role: name }) : t('admin.users.grantRole', { role: name })}
              >
                {held ? t('admin.users.revokeShort') : t('admin.users.grantShort')}
              </Button>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

export function UserDetailView(props: UserDetailViewProps) {
  const t = useT()
  const { formatDate, formatNumber } = useIntl()
  const { status, user, blocked, onRetry, dialogs } = props
  const when = (at: string | null, never: string) => (at === null ? never : formatDate(at, { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }))
  return (
    <AdminPageShell kind="detail">
      <BackLink />
      {status === 'loading' ? (
        <div role="status" aria-label={t('common.loading')} className="flex flex-col gap-4">
          <Skeleton className="h-12 w-2/3" />
          <Skeleton className="h-40" />
        </div>
      ) : status === 'notFound' ? (
        <SectionSurface>
          <Empty>
            <EmptyHeader>
              <EmptyTitle>{t('admin.users.notFound')}</EmptyTitle>
              <EmptyDescription>{t('admin.users.backToList')}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </SectionSurface>
      ) : status === 'error' || status === 'offline' || user === null ? (
        <Alert variant={status === 'offline' ? 'default' : 'destructive'}>
          {status === 'offline' ? <WifiOffIcon aria-hidden="true" /> : null}
          <AlertTitle>{t('admin.users.loadFailed')}</AlertTitle>
          {status === 'offline' ? <AlertDescription>{t('common.table.offline')}</AlertDescription> : null}
          <AlertAction>
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {t('common.retry')}
            </Button>
          </AlertAction>
        </Alert>
      ) : (
        <>
          <header data-part="ph" className="flex flex-col items-start gap-4 xl:flex-row xl:justify-between xl:gap-6">
            <div className="flex min-w-0 flex-col gap-2">
              <h1 data-free-name="" className="text-balance break-words type-title text-foreground md:max-lg:type-heading">{user.displayName ?? user.email}</h1>
              {user.displayName === null ? null : <p className="break-all type-body text-muted-foreground">{user.email}</p>}
              <span className="flex flex-wrap gap-1.5">
                <AccountStatusBadge status={user.status} />
              </span>
            </div>
            <ManageMenu {...props} user={user} />
          </header>
          {blocked === null ? null : <p className="text-pretty type-meta text-muted-foreground">{t(BLOCK_LABEL[blocked])}</p>}
          {user.deactivatedAt === null ? null : (
            <Alert variant="destructive">
              <AlertDescription>{t('admin.users.deactivatedNote', { date: when(user.deactivatedAt, ''), reason: user.deactivationReason ?? '—' })}</AlertDescription>
            </Alert>
          )}
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="@container flex min-w-0 flex-col gap-10 lg:col-span-7">
              <Section id="user-profile" title={t('admin.users.profile.title')}>
                <div className="flex flex-col items-start gap-4">
                  <div className="w-full min-w-0">
                  <Facts
                    stacked
                    items={[
                      { label: t('admin.users.profile.name'), value: user.displayName ?? t('admin.users.profile.noName'), freeName: user.displayName !== null },
                      { label: t('admin.users.profile.goal'), value: isLearningGoal(user.learningGoal) ? t(`profile.goal.${user.learningGoal}`) : t('admin.users.profile.noLanguage') },
                    ]}
                  />
                  </div>
                  {props.rights.edit ? (
                    <Button variant="outline" size="sm" disabled={blocked !== null || props.busy} onClick={props.onEditProfile}>
                      <PencilIcon data-icon="inline-start" aria-hidden="true" />
                      {t('admin.users.profile.edit')}
                    </Button>
                  ) : null}
                </div>
              </Section>
              <Section id="user-account" title={t('admin.users.account')}>
                <Facts
                  items={[
                    { label: t('admin.users.createdAt'), value: when(user.createdAt, '') },
                    { label: t('admin.users.lastSignInLabel'), value: when(user.lastSignInAt, t('admin.users.neverSignedIn')) },
                    { label: t('admin.users.lastStudy'), value: when(user.lastStudyAt, '—') },
                  ]}
                />
              </Section>
              <Section id="user-usage" title={t('admin.users.usage')}>
                <Facts
                  items={[
                    { label: t('admin.users.decks'), value: formatNumber(user.deckCount) },
                    { label: t('admin.users.cards'), value: formatNumber(user.cardCount) },
                    { label: t('admin.users.sessions'), value: formatNumber(user.sessionCount) },
                  ]}
                />
              </Section>
            </div>
            <div className="@container flex min-w-0 flex-col gap-10 lg:col-span-5">
              <RolesSection {...props} user={user} />
              {props.coins}
            </div>
          </div>
        </>
      )}
      {dialogs}
    </AdminPageShell>
  )
}
