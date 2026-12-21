import { ChevronDownIcon } from 'lucide-react'
import { useId, useMemo, useState, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Dialog, DialogBody, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'

import { buildCuratedImport, defaultFieldMapping, OPTIONAL_FIELDS, REQUIRED_FIELDS, withFieldColumn, type FieldMapping, type ImportCard, type ImportField } from '../domain/curated-import'

import { ImportFileField } from './import-file-field'

export interface CuratedImportDialogProps {
  busy: boolean
  fileName: string | undefined
  rows: string[][] | null
  readFailed: boolean
  onFile: (file: File) => void
  onImport: (cards: ImportCard[]) => void
  onClose: () => void
}

const NONE = 'none'
const PREVIEW_CARDS = 5
const SHOWN_ERRORS = 8

function ColumnSelect({ field, mapping, labels, disabled, onChange }: { field: ImportField; mapping: FieldMapping; labels: readonly string[]; disabled: boolean; onChange: (field: ImportField, column: number | null) => void }) {
  const t = useT()
  const id = useId()
  const items = [{ value: NONE, label: t('admin.import.none') }, ...labels.map((label, index) => ({ value: String(index), label }))]
  const column = mapping[field]
  return (
    <Field data-disabled={disabled || undefined} className="min-w-0">
      <FieldLabel htmlFor={id}>{t(`admin.import.field.${field}`)}</FieldLabel>
      <Select items={items} value={column === null ? NONE : String(column)} onValueChange={(next: string | null) => onChange(field, next === null || next === NONE ? null : Number(next))} disabled={disabled}>
        <SelectTrigger id={id} size="sm" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  )
}

export function CuratedImportDialog({ busy, fileName, rows, readFailed, onFile, onImport, onClose }: CuratedImportDialogProps) {
  const t = useT()
  const headerId = useId()
  const [headerRow, setHeaderRow] = useState(true)
  const [mappingState, setMappingState] = useState<{ rows: string[][] | null; mapping: FieldMapping }>({ rows: null, mapping: defaultFieldMapping(0) })
  const columns = rows?.reduce((most, row) => Math.max(most, row.length), 0) ?? 0
  const mapping = mappingState.rows === rows ? mappingState.mapping : defaultFieldMapping(columns)
  const setColumn = (field: ImportField, column: number | null) => setMappingState({ rows, mapping: withFieldColumn(mapping, field, column) })
  const first = rows?.[0] ?? []
  const labels = Array.from({ length: columns }, (_, index) => {
    const cell = headerRow ? (first[index] ?? '').trim() : ''
    return cell === '' ? t('admin.import.column', { n: index + 1 }) : `${t('admin.import.column', { n: index + 1 })}: ${cell.slice(0, 30)}`
  })
  const preview = useMemo(() => (rows === null ? null : buildCuratedImport(rows, mapping, headerRow)), [rows, mapping, headerRow])
  const ready = preview !== null && preview.ok && preview.cards.length > 0
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (preview !== null && preview.ok && preview.cards.length > 0) onImport(preview.cards)
  }
  const fileField = <ImportFileField fileName={fileName} readFailed={readFailed} problem={preview !== null && !preview.ok ? t(`admin.import.error.${preview.error}`) : null} disabled={busy} onFile={onFile} />
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent closeLabel={t('common.cancel')} className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('admin.import.title')}</DialogTitle>
          <DialogDescription>{t('admin.import.dialogHint')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex min-h-0 min-w-0 flex-col gap-6">
          <DialogBody>
            {rows === null ? fileField : null}
            {rows === null && preview === null ? null : (
            <FieldGroup>
              {rows === null ? null : fileField}
              {rows === null ? null : (
                <>
                  <Field orientation="horizontal" data-disabled={busy || undefined}>
                    <Checkbox id={headerId} checked={headerRow} onCheckedChange={(checked) => setHeaderRow(checked === true)} disabled={busy} />
                    <FieldLabel htmlFor={headerId}>{t('admin.import.header')}</FieldLabel>
                  </Field>
                  <div className="grid min-w-0 grid-cols-1 gap-6 sm:grid-cols-2">
                    {REQUIRED_FIELDS.map((field) => (
                      <ColumnSelect key={field} field={field} mapping={mapping} labels={labels} disabled={busy} onChange={setColumn} />
                    ))}
                  </div>
                  <Collapsible className="flex min-w-0 flex-col gap-2">
                    <CollapsibleTrigger render={<Button type="button" variant="ghost" className="self-start" />}>
                      {t('admin.import.optional')}
                      <ChevronDownIcon data-icon="inline-end" aria-hidden="true" />
                    </CollapsibleTrigger>
                    <p className="text-pretty type-meta text-muted-foreground">{t('admin.import.optionalHint')}</p>
                    <CollapsibleContent className="grid min-w-0 grid-cols-1 gap-6 sm:grid-cols-2">
                      {OPTIONAL_FIELDS.map((field) => (
                        <ColumnSelect key={field} field={field} mapping={mapping} labels={labels} disabled={busy} onChange={setColumn} />
                      ))}
                    </CollapsibleContent>
                  </Collapsible>
                </>
              )}
              {preview !== null && preview.ok ? <ImportPreviewList preview={preview} /> : null}
            </FieldGroup>
            )}
          </DialogBody>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" disabled={busy} />}>{t('common.cancel')}</DialogClose>
            <Button type="submit" disabled={busy || !ready}>
              {busy ? <Spinner data-icon="inline-start" /> : null}
              {ready ? t('admin.import.confirm', { count: preview.cards.length }) : t('admin.import.confirmNone')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ImportPreviewList({ preview }: { preview: Extract<NonNullable<ReturnType<typeof buildCuratedImport>>, { ok: true }> }) {
  const t = useT()
  const summary = [t('admin.import.ready', { count: preview.cards.length }), ...(preview.errors.length > 0 ? [t('admin.import.errors', { count: preview.errors.length })] : []), ...(preview.blankRows > 0 ? [t('admin.import.blank', { count: preview.blankRows })] : [])].join(' · ')
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p role="status" className="type-body text-foreground">
        {summary}
      </p>
      {preview.cards.length > 0 ? (
        <ul aria-label={t('admin.import.preview')} className="flex flex-col divide-y divide-border rounded-2xl bg-muted">
          {preview.cards.slice(0, PREVIEW_CARDS).map((card, index) => (
            <li key={index} className="grid min-w-0 grid-cols-2 gap-4 px-4 py-2">
              <span className="min-w-0 truncate whitespace-nowrap type-body text-foreground">{card.firstText}</span>
              <span className="min-w-0 truncate whitespace-nowrap type-body text-muted-foreground">{card.secondText}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {preview.errors.length > 0 ? (
        <div className="flex min-w-0 flex-col gap-1">
          <p className="type-label text-destructive">{t('admin.import.errorsTitle')}</p>
          <ul aria-label={t('admin.import.errorsTitle')} className="flex flex-col gap-1 type-meta text-muted-foreground">
            {preview.errors.slice(0, SHOWN_ERRORS).map((error) => (
              <li key={error.row}>{t('admin.import.errorRow', { row: error.row, problems: error.problems.map((problem) => t(`admin.import.problem.${problem}`)).join(', ') })}</li>
            ))}
            {preview.errors.length > SHOWN_ERRORS ? <li>{t('admin.import.moreErrors', { count: preview.errors.length - SHOWN_ERRORS })}</li> : null}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
