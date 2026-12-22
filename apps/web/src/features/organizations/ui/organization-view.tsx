import { ArrowLeftIcon, EllipsisIcon, RotateCcwIcon, WifiOffIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useT } from '@/shared/hooks/use-t'
import { AdminPageShell, AppLink, SectionSurface, sectionSurfaceClassName } from '@/shared/ui'

import type { AdminOrgDetail, AdminOrgMember } from '../data/org-admin'

export type OrgTab = 'members' | 'classes' | 'exams'

export interface OrganizationViewProps {
  status: 'loading' | 'error' | 'offline' | 'notFound' | 'ready'
  org: AdminOrgDetail | null
  tab: OrgTab
  onTabChange: (tab: OrgTab) => void
  busy: boolean
  onRetry: () => void
  onRename: () => void
  onTransfer: () => void
  onSuspend: () => void
  onReopen: () => void
  dialogs: ReactNode
}

const ROW = 'flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 md:px-5'

function Rows({ label, empty, children, count }: { label: string; empty: string; children: ReactNode; count: number }) {
  if (count === 0) {
    return (
      <SectionSurface surface="outlined" className="border-dashed bg-surface-raised/60 px-5 py-8 text-center">
        <p className="type-body text-muted-foreground">{empty}</p>
      </SectionSurface>
    )
  }
  return (
    <ul
      aria-label={label}
      data-slot="section-surface"
      data-surface="raised"
      className={sectionSurfaceClassName({ density: 'flush', className: 'flex flex-col divide-y divide-border overflow-hidden' })}
    >
      {children}
    </ul>
  )
}

function MemberRow({ member }: { member: AdminOrgMember }) {
  const t = useT()
  const rights = [member.classCreate ? t('admin.orgs.right.classCreate') : null, member.libraryView ? t('admin.orgs.right.library') : null].filter((right) => right !== null)
  return (
    <li className={ROW}>
      <span className="flex min-w-0 flex-col gap-0.5">
        <AppLink to="/admin/users/$userId" params={{ userId: member.userId }} data-free-name="" className="inline-flex min-h-11 w-fit items-center rounded-md text-balance break-words type-item text-foreground underline-offset-4 hover:underline">
          {member.displayName ?? member.email}
        </AppLink>
        <span className="text-pretty type-meta text-muted-foreground">
          {member.role === 'owner' ? null : rights.length === 0 ? t('admin.orgs.noRights') : t('admin.orgs.rights', { rights: rights.join(', ') })}
        </span>
      </span>
      <Badge variant={member.role === 'owner' ? 'accent' : 'secondary'}>{t(member.role === 'owner' ? 'admin.orgs.role.owner' : 'admin.orgs.role.teacher')}</Badge>
    </li>
  )
}

export function OrganizationView({ status, org, tab, onTabChange, busy, onRetry, onRename, onTransfer, onSuspend, onReopen, dialogs }: OrganizationViewProps) {
  const t = useT()
  const { formatDate } = useIntl()
  const date = (at: string) => formatDate(at, { day: 'numeric', month: 'numeric', year: 'numeric' })
  return (
    <AdminPageShell kind="detail">
      <AppLink to="/admin/organizations" className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'self-start' })}>
        <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
        {t('admin.orgs.backToList')}
      </AppLink>
      {status === 'loading' ? (
        <div role="status" aria-label={t('common.loading')} className="flex flex-col gap-4">
          <Skeleton className="h-12 w-2/3" />
          <Skeleton className="h-40" />
        </div>
      ) : status === 'notFound' ? (
        <SectionSurface>
          <Empty>
            <EmptyHeader>
              <EmptyTitle>{t('admin.orgs.notFound')}</EmptyTitle>
              <EmptyDescription>{t('admin.orgs.backToList')}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </SectionSurface>
      ) : status === 'error' || status === 'offline' || org === null ? (
        <Alert variant={status === 'offline' ? 'default' : 'destructive'}>
          {status === 'offline' ? <WifiOffIcon aria-hidden="true" /> : null}
          <AlertTitle>{t('admin.orgs.loadFailed')}</AlertTitle>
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
              <h1 data-free-name="" className="text-balance break-words type-title text-foreground md:max-lg:type-heading">{org.name}</h1>
              <p className="text-pretty type-meta text-muted-foreground">{`${t('admin.orgs.since', { date: date(org.createdAt) })} · ${t('admin.orgs.viewLogged')}`}</p>
              {org.status === 'suspended' ? (
                <span className="flex">
                  <Badge variant="outline">{t('admin.orgs.status.suspended')}</Badge>
                </span>
              ) : null}
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" />}>
                <EllipsisIcon data-icon="inline-start" aria-hidden="true" />
                {t('admin.orgs.manage')}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuGroup>
                  <DropdownMenuItem disabled={busy} onClick={onRename}>
                    {t('admin.orgs.rename.open')}
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={busy || org.status === 'suspended'} onClick={onTransfer}>
                    {t('admin.orgs.transfer.open')}
                  </DropdownMenuItem>
                  {org.status === 'suspended' ? (
                    <DropdownMenuItem disabled={busy} onClick={onReopen}>
                      {t('admin.orgs.reopen')}
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem variant="destructive" disabled={busy} onClick={onSuspend}>
                      {t('admin.orgs.suspend.open')}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </header>
          {org.status === 'suspended' ? (
            <Alert variant="destructive">
              <AlertDescription>{t('admin.orgs.suspendedNote')}</AlertDescription>
            </Alert>
          ) : null}
          <Tabs value={tab} onValueChange={(value: OrgTab) => onTabChange(value)} className="min-w-0 gap-5">
            <TabsList aria-label={t('admin.orgs.tabs')} className="grid w-full grid-cols-3 sm:w-fit">
              <TabsTrigger value="members">{t('admin.orgs.tab.members')}</TabsTrigger>
              <TabsTrigger value="classes">{t('admin.orgs.tab.classes')}</TabsTrigger>
              <TabsTrigger value="exams">{t('admin.orgs.tab.exams')}</TabsTrigger>
            </TabsList>
            <TabsContent value="members">
              <Rows label={t('admin.orgs.tab.members')} empty={t('admin.orgs.noMembers')} count={org.members.length}>
                {org.members.map((member) => (
                  <MemberRow key={member.userId} member={member} />
                ))}
              </Rows>
            </TabsContent>
            <TabsContent value="classes">
              <Rows label={t('admin.orgs.tab.classes')} empty={t('admin.orgs.noClasses')} count={org.classes.length}>
                {org.classes.map((entry) => (
                  <li key={entry.id} className={ROW}>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-pretty type-item text-foreground">{entry.name}</span>
                      <span className="type-meta text-muted-foreground">{t('admin.orgs.classFacts', { students: entry.studentCount, assignments: entry.assignmentCount })}</span>
                    </span>
                    {entry.archivedAt === null ? null : <Badge variant="secondary">{t('admin.orgs.archived')}</Badge>}
                  </li>
                ))}
              </Rows>
            </TabsContent>
            <TabsContent value="exams">
              <Rows label={t('admin.orgs.tab.exams')} empty={t('admin.orgs.noExams')} count={org.exams.length}>
                {org.exams.map((exam) => (
                  <li key={exam.id} className={ROW}>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-pretty type-item text-foreground">{exam.title}</span>
                      <span className="type-meta text-muted-foreground">{`${exam.code} · ${t('admin.orgs.examUpdated', { date: date(exam.updatedAt) })}`}</span>
                    </span>
                    {exam.archivedAt === null ? null : <Badge variant="secondary">{t('admin.orgs.archived')}</Badge>}
                  </li>
                ))}
              </Rows>
            </TabsContent>
          </Tabs>
        </>
      )}
      {dialogs}
    </AdminPageShell>
  )
}
