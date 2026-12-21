import { ArchiveIcon, ArchiveRestoreIcon, BarChart3Icon, CheckIcon, ChevronLeftIcon, CopyIcon, LinkIcon, PencilIcon, RefreshCwIcon, RotateCcwIcon, WifiOffIcon } from 'lucide-react'
import { useId, type ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, AppLink, ConfirmDialog } from '@/shared/ui'

import { ClassMarkTile } from './class-mark-tile'
import { ClassMenu, type ClassMenuEntry } from './class-menu'
import { CLASS_STAGE_PILL, ClassStage } from './class-stage'
import { TeachClassAssignments } from './teach-class-assignments'
import { TeachClassMembers } from './teach-class-members'
import type { TeachAssignmentRow, TeachConfirm, TeachMemberRow } from './teach-class-types'

export type { TeachAssignmentRow, TeachConfirm, TeachMemberRow }

export interface TeachClassViewProps {
  status: 'loading' | 'error' | 'offline' | 'notFound' | 'ready'
  onRetry: () => void
  name: string
  mark: string
  illustration: { key: number | null; seed: string }
  studentCount: number
  code: string
  codeEnabled: boolean
  archived: boolean
  canManage: boolean
  copied: boolean
  onCopy: () => void
  assignments: { status: 'loading' | 'error' | 'ready'; rows: readonly TeachAssignmentRow[]; onRetry: () => void }
  members: { status: 'loading' | 'error' | 'ready'; rows: readonly TeachMemberRow[]; onRetry: () => void }
  showList: boolean
  onShowListChange: (show: boolean) => void
  onAssign: () => void
  onInvite: () => void
  onRename: () => void
  onToggleCode: () => void
  onUnarchive: () => void
  confirm: { value: TeachConfirm | null; onChange: (value: TeachConfirm | null) => void; onConfirm: () => void; pending: boolean }
  sheets: ReactNode
}

const PAGE_SHELL = 'relative isolate flex flex-1 flex-col bg-surface-tint pb-12 md:pb-16'

function CodeCard({ props }: { props: TeachClassViewProps & { classId: string } }) {
  const t = useT()
  const { code, codeEnabled, copied, onCopy, archived, onToggleCode, onInvite } = props
  const switchLabel = useId()
  return (
    <div data-part="band/code" className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-4xl border border-border bg-surface-raised p-4 shadow-popover-elevated md:gap-y-4 md:px-6 md:py-5">
      <div className="flex flex-col gap-1">
        <span className="type-meta text-muted-foreground">{t('class.detail.code')}</span>
        <span data-part="band/code/mono" className={cn('type-title tabular-nums', codeEnabled ? 'text-foreground' : 'text-muted-foreground line-through')} aria-label={t('class.detail.codeLabel', { code })}>
          {code}
        </span>
      </div>
      <Button data-part="band/code/copy" variant="outline" disabled={!codeEnabled || archived} onClick={onCopy}>
        {copied ? <CheckIcon data-icon="inline-start" aria-hidden="true" /> : <CopyIcon data-icon="inline-start" aria-hidden="true" />}
        {t('class.detail.copy')}
      </Button>
      <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-3 md:ml-auto md:w-auto md:gap-x-6">
        <div data-part="band/code/switch" className="flex items-center gap-3">
          <span id={switchLabel} className="type-label text-muted-foreground">{t('class.detail.codeSwitch')}</span>
          <Switch aria-labelledby={switchLabel} checked={codeEnabled} disabled={archived} onCheckedChange={() => onToggleCode()} />
        </div>
        <ActionGroup>
          <AppLink to="/teach/classes/$classId/heatmap" params={{ classId: props.classId }} className={buttonVariants({ variant: 'secondary' })}>
            <BarChart3Icon data-icon="inline-start" aria-hidden="true" />
            {t('class.detail.heatmap')}
          </AppLink>
          {archived ? null : (
            <Button data-part="band/code/invite" variant="secondary" onClick={onInvite}>
              <LinkIcon data-icon="inline-start" aria-hidden="true" />
              {t('class.invite.title')}
            </Button>
          )}
        </ActionGroup>
      </div>
      <p role="status" className="basis-full border-t border-border pt-3 text-pretty type-meta text-muted-foreground">
        {copied ? t('class.detail.copied') : archived ? t('class.detail.archivedNote') : codeEnabled ? t('class.detail.codeHint') : t('class.detail.codeOff')}
      </p>
    </div>
  )
}

function useMenuEntries(props: TeachClassViewProps): ClassMenuEntry[] {
  const t = useT()
  const { archived, canManage, onRename, onUnarchive, confirm } = props
  if (archived) return canManage ? [{ icon: ArchiveRestoreIcon, label: t('class.menu.unarchive'), onSelect: onUnarchive }] : []
  const entries: ClassMenuEntry[] = [{ icon: RefreshCwIcon, label: t('class.menu.rotate'), onSelect: () => confirm.onChange({ kind: 'rotate' }) }]
  if (canManage) {
    entries.push({ icon: PencilIcon, label: t('class.menu.rename'), onSelect: onRename }, { icon: ArchiveIcon, label: t('class.menu.archive'), onSelect: () => confirm.onChange({ kind: 'archive' }), destructive: true })
  }
  return entries
}

function Confirm({ props }: { props: TeachClassViewProps }) {
  const t = useT()
  const { value, onChange, onConfirm, pending } = props.confirm
  const texts =
    value?.kind === 'remove'
      ? { title: t('class.member.removeTitle', { name: value.name }), description: t('class.member.removeBody'), confirm: t('class.member.remove') }
      : value?.kind === 'archive'
        ? { title: t('class.archive.title'), description: t('class.archive.body'), confirm: t('class.menu.archive') }
        : { title: t('class.rotate.title'), description: t('class.rotate.body'), confirm: t('class.menu.rotate') }
  return (
    <ConfirmDialog
      open={value !== null}
      onOpenChange={(open) => !open && onChange(null)}
      title={texts.title}
      description={texts.description}
      confirmLabel={texts.confirm}
      cancelLabel={t('common.cancel')}
      onConfirm={onConfirm}
      destructive
      pending={pending}
    />
  )
}

export function TeachClassView(props: TeachClassViewProps & { classId: string }) {
  const t = useT()
  const entries = useMenuEntries(props)
  const back = (
    <AppLink data-part="band/more" to="/teach/classes" className="inline-flex min-h-11 items-center gap-1 self-start type-label text-muted-foreground hover:text-foreground max-md:hidden">
      <ChevronLeftIcon aria-hidden="true" className="size-4" />
      {t('class.teach.title')}
    </AppLink>
  )
  if (props.status !== 'ready') {
    return (
      <div className={PAGE_SHELL}>
        <div className="mx-auto flex w-full max-w-312 flex-col gap-6 px-4 pt-6 md:px-6">
          {back}
          {props.status === 'loading' ? (
            <div role="status" aria-label={t('common.loading')} className="flex flex-col gap-4 rounded-4xl border border-border bg-surface-raised p-6 shadow-card-rest">
              <Skeleton className="h-32" />
              <Skeleton className="h-24" />
            </div>
          ) : props.status === 'notFound' ? (
            <div className="rounded-4xl border border-border bg-surface-raised p-6 shadow-card-rest">
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>{t('class.detail.notFoundTitle')}</EmptyTitle>
                  <EmptyDescription>{t('class.detail.notFoundBody')}</EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <AppLink to="/teach/classes" className={buttonVariants({ variant: 'outline' })}>
                    {t('class.teach.title')}
                  </AppLink>
                </EmptyContent>
              </Empty>
            </div>
          ) : (
            <Alert variant={props.status === 'offline' ? 'default' : 'destructive'}>
              {props.status === 'offline' ? <WifiOffIcon aria-hidden="true" /> : null}
              <AlertTitle>{t(props.status === 'offline' ? 'class.myClasses.offlineTitle' : 'class.teach.errorTitle')}</AlertTitle>
              <AlertDescription>{t(props.status === 'offline' ? 'class.myClasses.offlineBody' : 'class.teach.errorBody')}</AlertDescription>
              <AlertAction>
                <Button variant="outline" size="sm" onClick={props.onRetry}>
                  <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                  {t('common.retry')}
                </Button>
              </AlertAction>
            </Alert>
          )}
        </div>
      </div>
    )
  }
  const activeAssignments = props.assignments.status === 'ready' ? props.assignments.rows.filter((row) => row.kind !== 'revoked') : []
  const pendingTotal = activeAssignments.reduce((sum, row) => sum + row.pending, 0)
  return (
    <div className={PAGE_SHELL}>
      <ClassStage part="band" labelledBy="teach-class-title" glow="class" bandClassName="pb-12 md:pb-16" tray={<CodeCard props={props} />}>
        <div className="flex flex-col gap-3 md:gap-4">
          {back}
          <div data-part="band/cbanner" className="flex items-start gap-4 md:items-center md:gap-7">
            <ClassMarkTile part="band/cbanner/cmono" mark={props.mark} illustration={props.illustration} />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <h1 id="teach-class-title" data-part="band/cbanner/h1" data-free-name="" aria-label={props.name} className="max-w-3xl text-balance type-display text-foreground">
                {glueLastWord(props.name)}
              </h1>
              <div className="flex flex-wrap items-center gap-2">
                <p data-part="band/cbanner/lead" className="type-lead text-muted-foreground tabular-nums">{t('class.detail.lead', { count: props.studentCount })}</p>
                {activeAssignments.length > 0 ? (
                  <span className={CLASS_STAGE_PILL}>{t('class.detail.assignmentsCount', { count: activeAssignments.length })}</span>
                ) : null}
                {pendingTotal > 0 ? (
                  <Badge variant="accent">{t('class.detail.needsReview', { count: pendingTotal })}</Badge>
                ) : null}
                {props.archived ? <span className={CLASS_STAGE_PILL}>{t('class.detail.archived')}</span> : null}
              </div>
            </div>
            {entries.length === 0 ? null : <ClassMenu part="band/cbanner/rbtn" label={t('class.detail.manage')} entries={entries} />}
          </div>
        </div>
      </ClassStage>
      <div className="mx-auto grid w-full max-w-312 grid-cols-1 gap-6 px-4 pt-6 md:px-6 md:pt-8 lg:grid-cols-12">
        <TeachClassAssignments assignments={props.assignments} archived={props.archived} onAssign={props.onAssign} classId={props.classId} className="lg:col-span-7" />
        <TeachClassMembers members={props.members} showList={props.showList} onShowListChange={props.onShowListChange} archived={props.archived} onRemove={(row) => props.confirm.onChange({ kind: 'remove', userId: row.userId, name: row.name })} className="lg:col-span-5" />
      </div>
      <Confirm props={props} />
      {props.sheets}
    </div>
  )
}
