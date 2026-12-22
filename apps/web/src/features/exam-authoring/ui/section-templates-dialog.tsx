import { ArrowDownIcon, ArrowUpIcon, PlusIcon, XIcon } from 'lucide-react'
import { useId, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { ConfirmDialog } from '@/shared/ui'

import { rangesOf, SECTION_GROUP_COUNT_MAX, SECTION_LABEL_MAX, type QuestionContent, type SectionGroupRow, type SectionRowProblem } from '../domain/section-templates'

export interface SectionTemplatesDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  frameName: string
  sectionCount: number
  rows: readonly SectionGroupRow[]
  onRowsChange: (rows: SectionGroupRow[]) => void
  onAdd: () => void
  onMove: (index: number, delta: -1 | 1) => void
  problems: readonly SectionRowProblem[]
  pending: boolean
  onSubmit: () => void
}

function SectionRow({ row, index, last, range, problems, pending, onChange, onMove, onRemove }: {
  row: SectionGroupRow
  index: number
  last: boolean
  range: { first: number; last: number }
  problems: readonly SectionRowProblem[]
  pending: boolean
  onChange: (patch: Partial<SectionGroupRow>) => void
  onMove: (delta: -1 | 1) => void
  onRemove: () => void
}) {
  const t = useT()
  const ids = { label: useId(), count: useId(), passage: useId() }
  const position = index + 1
  const mine = problems.filter((problem) => problem.index === index)
  const message = (problem: SectionRowProblem) => t(`admin.exams.templates.structure.problem.${problem.code}` as MessageId, { max: problem.code === 'label_invalid' ? SECTION_LABEL_MAX : SECTION_GROUP_COUNT_MAX })
  return (
    <li className="flex min-w-0 flex-col gap-3 py-4 first:pt-0">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <span className="type-label text-muted-foreground">{t('admin.exams.templates.structure.range', { first: range.first, last: Math.max(range.first, range.last) })}</span>
        <div className="flex shrink-0 items-center gap-2">
          <Button type="button" variant="ghost" size="icon-sm" aria-label={t('admin.exams.templates.structure.up', { index: position })} onClick={() => onMove(-1)} disabled={pending || index === 0}>
            <ArrowUpIcon aria-hidden="true" />
          </Button>
          <Button type="button" variant="ghost" size="icon-sm" aria-label={t('admin.exams.templates.structure.down', { index: position })} onClick={() => onMove(1)} disabled={pending || last}>
            <ArrowDownIcon aria-hidden="true" />
          </Button>
          <Button type="button" variant="ghost" size="icon-sm" aria-label={t('admin.exams.templates.structure.remove', { index: position })} onClick={onRemove} disabled={pending}>
            <XIcon aria-hidden="true" />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-3">
        <Field data-invalid={mine.some((problem) => problem.code !== 'count_invalid') || undefined}>
          <FieldLabel htmlFor={ids.label} className="sr-only">
            {t('admin.exams.templates.structure.label', { index: position })}
          </FieldLabel>
          <Input id={ids.label} size="compact" autoComplete="off" value={row.label} onChange={(event) => onChange({ label: event.target.value })} disabled={pending} />
        </Field>
        <Field data-invalid={mine.some((problem) => problem.code === 'count_invalid') || undefined}>
          <FieldLabel htmlFor={ids.count} className="sr-only">
            {t('admin.exams.templates.structure.count', { index: position })}
          </FieldLabel>
          <Input id={ids.count} size="compact" inputMode="numeric" autoComplete="off" value={row.questionCount} onChange={(event) => onChange({ questionCount: event.target.value })} disabled={pending} />
        </Field>
      </div>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <Field orientation="horizontal" className="w-auto">
          <Checkbox id={ids.passage} checked={row.hasPassage} onCheckedChange={(checked: boolean) => onChange({ hasPassage: checked })} disabled={pending} />
          <FieldLabel htmlFor={ids.passage}>{t('admin.exams.templates.structure.passage')}</FieldLabel>
        </Field>
        <ToggleGroup
          aria-label={t('admin.exams.templates.structure.content', { index: position })}
          value={[row.questionContent]}
          onValueChange={(value: string[]) => value[0] !== undefined && onChange({ questionContent: value[0] as QuestionContent })}
          disabled={pending}
          className="grid grid-cols-2"
        >
          <ToggleGroupItem value="text">{t('admin.exams.templates.structure.contentText')}</ToggleGroupItem>
          <ToggleGroupItem value="image">{t('admin.exams.templates.structure.contentImage')}</ToggleGroupItem>
        </ToggleGroup>
      </div>
      {row.usedBy > 0 ? <p className="type-meta text-muted-foreground">{t('admin.exams.templates.structure.usedBy', { count: row.usedBy })}</p> : null}
      {mine.map((problem) => (
        <FieldError key={problem.code}>{message(problem)}</FieldError>
      ))}
    </li>
  )
}

export function SectionTemplatesDialog({ open, onOpenChange, frameName, sectionCount, rows, onRowsChange, onAdd, onMove, problems, pending, onSubmit }: SectionTemplatesDialogProps) {
  const t = useT()
  const ranges = rangesOf(rows)
  const total = ranges.reduce((sum, range) => sum + Math.max(0, range.last - range.first + 1), 0)
  const mismatch = problems.some((problem) => problem.code === 'total_mismatch')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }
  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent closeLabel={t('common.cancel')}>
        <DialogHeader>
          <DialogTitle>{t('admin.exams.templates.structure.title')}</DialogTitle>
          <DialogDescription>{t('admin.exams.templates.structure.body', { frame: frameName, count: sectionCount })}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex min-h-0 min-w-0 flex-1 flex-col gap-6">
          <DialogBody>
            <div className="grid grid-cols-2 gap-x-4 type-label text-muted-foreground">
              <span>{t('admin.exams.templates.structure.labelHeading')}</span>
              <span>{t('admin.exams.templates.structure.countHeading')}</span>
            </div>
            <ol className="flex flex-col divide-y divide-border">
              {rows.map((row, index) => (
                <SectionRow
                  key={row.key}
                  row={row}
                  index={index}
                  last={index === rows.length - 1}
                  range={ranges[index] ?? { first: 1, last: 0 }}
                  problems={problems}
                  pending={pending}
                  onChange={(patch) => onRowsChange(rows.map((one, at) => (at === index ? { ...one, ...patch } : one)))}
                  onMove={(delta) => onMove(index, delta)}
                  onRemove={() => onRowsChange(rows.filter((_, at) => at !== index))}
                />
              ))}
            </ol>
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
              <Button type="button" variant="outline" size="sm" onClick={onAdd} disabled={pending}>
                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                {t('admin.exams.templates.structure.add')}
              </Button>
              <p role="status" className={cn('type-meta', total === sectionCount ? 'text-muted-foreground' : 'text-destructive')}>
                {mismatch ? t('admin.exams.templates.structure.problem.total_mismatch', { done: total, total: sectionCount }) : t('admin.exams.templates.structure.total', { done: total, total: sectionCount })}
              </p>
            </div>
          </DialogBody>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" disabled={pending} />}>{t('common.cancel')}</DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              {t('admin.exams.templates.structure.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function SectionRemoveConfirm({ labels, pending, onClose, onConfirm }: { labels: readonly string[]; pending: boolean; onClose: () => void; onConfirm: () => void }) {
  const t = useT()
  return (
    <ConfirmDialog
      open={labels.length > 0}
      onOpenChange={(next) => !pending && !next && onClose()}
      title={t('admin.exams.templates.structure.removeConfirm.title')}
      description={t('admin.exams.templates.structure.removeConfirm.body', { labels: labels.join(', ') })}
      confirmLabel={t('admin.exams.templates.structure.removeConfirm.confirm')}
      cancelLabel={t('common.cancel')}
      onConfirm={onConfirm}
      destructive
      pending={pending}
    />
  )
}
