import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { DEFAULT_EXPORT_COLUMNS, EXPORT_COLUMNS, type ExportColumn } from '@/features/import'
import { useResetOnOpen } from '@/shared/hooks/use-reset-on-open'
import { useT } from '@/shared/hooks/use-t'

const LOCKED: readonly ExportColumn[] = ['firstText', 'secondText']

const COLUMN_LABEL = {
  firstText: 'export.col.text',
  secondText: 'export.col.text',
  firstTranscription: 'export.col.transcription',
  secondTranscription: 'export.col.transcription',
  firstExample: 'export.col.example',
  secondExample: 'export.col.example',
  firstNote: 'export.col.note',
  secondNote: 'export.col.note',
  box: 'export.col.box',
} as const

const SIDE_LABEL = { first: 'card.editor.frontSide', second: 'card.editor.backSide' } as const

export interface ExportCsvDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  pending: boolean
  onConfirm: (columns: readonly ExportColumn[]) => void
}

export function ExportCsvDialog({ open, onOpenChange, pending, onConfirm }: ExportCsvDialogProps) {
  const t = useT()
  const [columns, setColumns] = useState<readonly ExportColumn[]>(DEFAULT_EXPORT_COLUMNS)
  useResetOnOpen(open, () => setColumns(DEFAULT_EXPORT_COLUMNS))
  const toggle = (column: ExportColumn, checked: boolean) => setColumns((current) => (checked ? [...current, column] : current.filter((item) => item !== column)))
  const label = (column: ExportColumn) => (column === 'box' ? t(COLUMN_LABEL.box) : t('export.col.side', { side: t(SIDE_LABEL[column.startsWith('first') ? 'first' : 'second']), field: t(COLUMN_LABEL[column]) }))
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={t('common.close')}>
        <DialogHeader>
          <DialogTitle>{t('export.csv.title')}</DialogTitle>
          <DialogDescription>{t('export.csv.body')}</DialogDescription>
        </DialogHeader>
        <FieldSet>
          <FieldLegend variant="label" className="sr-only">
            {t('export.csv.title')}
          </FieldLegend>
          {EXPORT_COLUMNS.map((column) => (
            <Field key={column} orientation="horizontal" data-disabled={LOCKED.includes(column) || undefined}>
              <Checkbox id={`export-${column}`} checked={columns.includes(column)} disabled={LOCKED.includes(column)} onCheckedChange={(checked: boolean) => toggle(column, checked)} />
              <FieldLabel htmlFor={`export-${column}`}>{label(column)}</FieldLabel>
            </Field>
          ))}
        </FieldSet>
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button disabled={pending} onClick={() => onConfirm(columns)}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            {t('export.csv.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
