import { PencilIcon, PlusIcon, RotateCcwIcon, WifiOffIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup, adminPageVariants } from '@/shared/ui'

import type { ExamCatalogue, ExamFormat, ExamType } from '../domain/exam-catalogue'

export interface ExamFormatsViewProps {
  status: 'loading' | 'error' | 'offline' | 'ready'
  catalogue: ExamCatalogue
  canEdit: boolean
  onRetry: () => void
  onAddType: () => void
  onEditType: (type: ExamType) => void
  onAddFormat: (type: ExamType) => void
  onEditFormat: (format: ExamFormat) => void
  dialog: ReactNode
}

function UseBadge({ active }: { active: boolean }) {
  const t = useT()
  return <Badge variant={active ? 'secondary' : 'outline'}>{t(active ? 'admin.exams.catalogue.inUse' : 'admin.exams.catalogue.notInUse')}</Badge>
}

function FormatRow({ format, canEdit, onEdit }: { format: ExamFormat; canEdit: boolean; onEdit: () => void }) {
  const t = useT()
  return (
    <li className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-4">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="type-item break-words text-foreground">{format.name}</span>
        <span className="type-meta text-muted-foreground">
          {t('admin.exams.catalogue.formatMeta', {
            level: format.levelName ?? t('admin.exams.catalogue.noLevel'),
            delivery: t(format.delivery === 'pbt' ? 'admin.exams.catalogue.delivery.pbt' : 'admin.exams.catalogue.delivery.ibt'),
            frames: format.frameCount,
            exams: format.examCount,
          })}
        </span>
        {format.active ? null : <span className="type-meta text-muted-foreground">{t('admin.exams.catalogue.stopsNew')}</span>}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <UseBadge active={format.active} />
        {canEdit ? (
          <Button variant="ghost" size="sm" aria-label={t('admin.exams.catalogue.editFormat', { name: format.name })} onClick={onEdit}>
            <PencilIcon data-icon="inline-start" aria-hidden="true" />
            {t('admin.exams.catalogue.editShort')}
          </Button>
        ) : null}
      </div>
    </li>
  )
}

function TypeSection({ type, formats, canEdit, onEdit, onAddFormat, onEditFormat }: { type: ExamType; formats: readonly ExamFormat[]; canEdit: boolean; onEdit: () => void; onAddFormat: () => void; onEditFormat: (format: ExamFormat) => void }) {
  const t = useT()
  const headingId = `exam-type-${type.id}`
  return (
    <section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-4">
      <div className="flex min-w-0 flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <h2 id={headingId} className="type-heading break-words text-foreground">
              {type.name}
            </h2>
            <UseBadge active={type.active} />
          </div>
          <p className="type-meta text-muted-foreground">{t('admin.exams.catalogue.typeMeta', { code: type.code, count: type.formatCount })}</p>
        </div>
        {canEdit ? (
          <ActionGroup className="gap-2">
            <Button variant="outline" size="sm" aria-label={t('admin.exams.catalogue.editType', { name: type.name })} onClick={onEdit}>
              <PencilIcon data-icon="inline-start" aria-hidden="true" />
              {t('admin.exams.catalogue.editShort')}
            </Button>
            <Button variant="outline" size="sm" aria-label={t('admin.exams.catalogue.addFormatTo', { name: type.name })} onClick={onAddFormat}>
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              {t('admin.exams.catalogue.addFormat')}
            </Button>
          </ActionGroup>
        ) : null}
      </div>
      {formats.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border px-5 py-6 text-pretty type-body text-muted-foreground">{t('admin.exams.catalogue.noFormats')}</p>
      ) : (
        <ul aria-label={type.name} className="flex flex-col divide-y divide-border overflow-hidden rounded-3xl border border-border bg-surface-raised shadow-card-rest">
          {formats.map((format) => (
            <FormatRow key={format.id} format={format} canEdit={canEdit} onEdit={() => onEditFormat(format)} />
          ))}
        </ul>
      )}
    </section>
  )
}

export function ExamFormatsView({ status, catalogue, canEdit, onRetry, onAddType, onEditType, onAddFormat, onEditFormat, dialog }: ExamFormatsViewProps) {
  const t = useT()
  return (
    <div className={adminPageVariants({ spacing: 'relaxed' })}>
      <header data-part="ph" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-balance type-title text-foreground max-md:sr-only">{t('admin.exams.catalogue.title')}</h1>
          <p className="max-w-2xl text-pretty type-meta text-muted-foreground">{t(canEdit ? 'admin.exams.catalogue.description' : 'admin.exams.catalogue.readOnly')}</p>
        </div>
        {canEdit ? (
          <Button onClick={onAddType}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            {t('admin.exams.catalogue.addType')}
          </Button>
        ) : null}
      </header>
      {status === 'loading' ? (
        <div role="status" aria-label={t('common.loading')} className="flex flex-col gap-4">
          <Skeleton className="h-8 w-1/3" />
          <Skeleton className="h-40" />
          <Skeleton className="h-8 w-1/3" />
        </div>
      ) : status === 'error' || status === 'offline' ? (
        <Alert variant={status === 'offline' ? 'default' : 'destructive'}>
          {status === 'offline' ? <WifiOffIcon aria-hidden="true" /> : null}
          <AlertTitle>{t('admin.exams.catalogue.loadFailed')}</AlertTitle>
          {status === 'offline' ? <AlertDescription>{t('common.table.offline')}</AlertDescription> : null}
          <AlertAction>
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {t('common.retry')}
            </Button>
          </AlertAction>
        </Alert>
      ) : catalogue.types.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border px-5 py-10 text-center type-body text-muted-foreground">{t('admin.exams.catalogue.empty')}</p>
      ) : (
        <div className="flex min-w-0 flex-col gap-12">
          {catalogue.types.map((type) => (
            <TypeSection
              key={type.id}
              type={type}
              formats={catalogue.formats.filter((format) => format.typeId === type.id)}
              canEdit={canEdit}
              onEdit={() => onEditType(type)}
              onAddFormat={() => onAddFormat(type)}
              onEditFormat={onEditFormat}
            />
          ))}
        </div>
      )}
      {dialog}
    </div>
  )
}
