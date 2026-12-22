import { EllipsisIcon, PlusIcon, RotateCcwIcon, WifiOffIcon } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup, AdminPageHeader, AdminPageShell, SectionSurface, sectionSurfaceClassName } from '@/shared/ui'

import type { ExamFrame, FrameStatus } from '../domain/exam-frame'
import { ExamFrameDetail } from './exam-frame-detail'
import { ExamFramesFilter, type ExamFramesFilterValue } from './exam-frames-filter'

export interface ExamFramesViewProps {
  status: 'loading' | 'error' | 'offline' | 'ready'
  frames: readonly ExamFrame[]
  formats: readonly { id: string; name: string }[]
  filter: ExamFramesFilterValue
  onFilterChange: (filter: ExamFramesFilterValue) => void
  canEdit: boolean
  onRetry: () => void
  onAdd: () => void
  onEdit: (frame: ExamFrame) => void
  onActivate: (frame: ExamFrame) => void
  onRetire: (frame: ExamFrame) => void
  onDelete: (frame: ExamFrame) => void
  dialog: ReactNode
}

const STATUS_LABEL: Readonly<Record<FrameStatus, MessageId>> = {
  draft: 'admin.exams.frames.status.draft',
  active: 'admin.exams.frames.status.active',
  retired: 'admin.exams.frames.status.retired',
}

function useFrameName() {
  const t = useT()
  return (frame: ExamFrame) =>
    t('admin.exams.frames.name', {
      skill: t(frame.skill === 'listening' ? 'admin.exams.skills.listening' : 'admin.exams.skills.reading'),
      edition: frame.edition ?? t('admin.exams.frames.noEdition'),
      version: frame.version,
    })
}

function FrameMenu({ frame, name, onEdit, onActivate, onRetire, onDelete }: { frame: ExamFrame; name: string; onEdit: () => void; onActivate: () => void; onRetire: () => void; onDelete: () => void }) {
  const t = useT()
  if (frame.status === 'retired') return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="sm" aria-label={t('admin.exams.frames.menu', { name })} />}>
        <EllipsisIcon data-icon="inline-start" aria-hidden="true" />
        {t('admin.exams.frames.menuShort')}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={onEdit}>{t(frame.status === 'draft' ? 'admin.exams.frames.edit' : 'admin.exams.frames.newVersion')}</DropdownMenuItem>
          {frame.status === 'draft' ? <DropdownMenuItem onClick={onActivate}>{t('admin.exams.frames.activate.open')}</DropdownMenuItem> : <DropdownMenuItem onClick={onRetire}>{t('admin.exams.frames.retire.open')}</DropdownMenuItem>}
          {frame.status === 'draft' && frame.examCount === 0 ? (
            <DropdownMenuItem variant="destructive" onClick={onDelete}>
              {t('admin.exams.frames.delete.open')}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function FrameRow({ frame, canEdit, actions }: { frame: ExamFrame; canEdit: boolean; actions: Pick<ExamFramesViewProps, 'onEdit' | 'onActivate' | 'onRetire' | 'onDelete'> }) {
  const t = useT()
  const frameName = useFrameName()
  const name = frameName(frame)
  const levels = frame.bands.filter((band) => band.level > 0)
  const [open, setOpen] = useState(false)
  const detailId = useId()
  return (
    <li className="flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-3 px-5 py-4">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="type-item break-words text-foreground">{name}</span>
        <span className="type-meta text-muted-foreground">
          {t('admin.exams.frames.meta', { count: frame.questionCount, minutes: Math.round(frame.durationSeconds / 60), score: frame.maxScore, first: frame.firstNumber })}
        </span>
        <span className="type-meta text-muted-foreground">
          {levels.length === 0 ? t('admin.exams.frames.noLevels') : t('admin.exams.frames.bands', { bands: levels.map((band) => t('admin.exams.frames.band', { level: band.level, min: band.minTotal })).join(' · ') })}
        </span>
        <span className="type-meta text-muted-foreground">
          {t('admin.exams.frames.groups', { count: frame.groupCount })}
          {frame.groupCount > 0 && !frame.consistent ? ` · ${t('admin.exams.frames.notCovered')}` : ''}
          {` · ${t('admin.exams.frames.usage', { exams: frame.examCount, published: frame.publishedCount })}`}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <Badge variant={frame.status === 'active' ? 'secondary' : frame.status === 'draft' ? 'accent' : 'outline'}>{t(STATUS_LABEL[frame.status])}</Badge>
        <ActionGroup className="gap-2">
          <Button variant="ghost" size="sm" aria-expanded={open} aria-controls={detailId} aria-label={t('admin.exams.frames.detail.openOf', { name })} onClick={() => setOpen(!open)}>
            {t(open ? 'admin.exams.frames.detail.close' : 'admin.exams.frames.detail.open')}
          </Button>
          {canEdit ? <FrameMenu frame={frame} name={name} onEdit={() => actions.onEdit(frame)} onActivate={() => actions.onActivate(frame)} onRetire={() => actions.onRetire(frame)} onDelete={() => actions.onDelete(frame)} /> : null}
        </ActionGroup>
      </div>
      {open ? <ExamFrameDetail frame={frame} id={detailId} /> : null}
    </li>
  )
}

function byFormat(frames: readonly ExamFrame[]): ExamFrame[][] {
  const groups = new Map<string, ExamFrame[]>()
  for (const frame of frames) groups.set(frame.formatId, [...(groups.get(frame.formatId) ?? []), frame])
  return [...groups.values()]
}

export function ExamFramesView({ status, frames, formats, filter, onFilterChange, canEdit, onRetry, onAdd, onEdit, onActivate, onRetire, onDelete, dialog }: ExamFramesViewProps) {
  const t = useT()
  const actions = { onEdit, onActivate, onRetire, onDelete }
  return (
    <AdminPageShell spacing="relaxed">
      <AdminPageHeader
        title={t('admin.exams.frames.title')}
        subtitle={t(canEdit ? 'admin.exams.frames.description' : 'admin.exams.frames.readOnly')}
        actions={
          canEdit ? (
            <Button onClick={onAdd}>
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              {t('admin.exams.frames.add')}
            </Button>
          ) : undefined
        }
      />
      {status === 'loading' ? (
        <div role="status" aria-label={t('common.loading')} className="flex flex-col gap-4">
          <Skeleton className="h-8 w-1/3" />
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : status === 'error' || status === 'offline' ? (
        <Alert variant={status === 'offline' ? 'default' : 'destructive'}>
          {status === 'offline' ? <WifiOffIcon aria-hidden="true" /> : null}
          <AlertTitle>{t('admin.exams.frames.loadFailed')}</AlertTitle>
          {status === 'offline' ? <AlertDescription>{t('common.table.offline')}</AlertDescription> : null}
          <AlertAction>
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {t('common.retry')}
            </Button>
          </AlertAction>
        </Alert>
      ) : formats.length === 0 ? (
        <SectionSurface surface="outlined" className="border-dashed px-5 py-10 text-center">
          <p className="type-body text-muted-foreground">{t('admin.exams.frames.empty')}</p>
        </SectionSurface>
      ) : (
        <ExamFramesFilter value={filter} formats={formats} onChange={onFilterChange} />
      )}
      {status !== 'ready' || formats.length === 0 ? null : frames.length === 0 ? (
        <SectionSurface surface="outlined" className="border-dashed px-5 py-10 text-center">
          <p className="type-body text-muted-foreground">{t('admin.exams.frames.filter.none')}</p>
        </SectionSurface>
      ) : (
        <div className="flex min-w-0 flex-col gap-12">
          {byFormat(frames).map((group) => {
            const [first] = group
            if (first === undefined) return null
            const headingId = `exam-frames-${first.formatId}`
            return (
              <section key={first.formatId} aria-labelledby={headingId} className="flex min-w-0 flex-col gap-4">
                <div className="flex min-w-0 flex-col gap-1">
                  <h2 id={headingId} className="type-heading break-words text-foreground">
                    {first.formatName}
                  </h2>
                  <p className="type-meta text-muted-foreground">
                    {t('admin.exams.frames.formatMeta', { code: first.formatCode, delivery: t(first.delivery === 'ibt' ? 'admin.exams.catalogue.delivery.ibt' : 'admin.exams.catalogue.delivery.pbt') })}
                  </p>
                </div>
                <ul
                  aria-label={first.formatName}
                  data-slot="section-surface"
                  data-surface="raised"
                  className={sectionSurfaceClassName({ density: 'flush', className: 'flex flex-col divide-y divide-border overflow-hidden' })}
                >
                  {group.map((frame) => (
                    <FrameRow key={frame.id} frame={frame} canEdit={canEdit} actions={actions} />
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      )}
      {dialog}
    </AdminPageShell>
  )
}
