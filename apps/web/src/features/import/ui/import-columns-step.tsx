import { FileSpreadsheetIcon } from 'lucide-react'
import { useId } from 'react'

import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useT } from '@/shared/hooks/use-t'

import type { ColumnRole } from '../screens/import-model'

export interface ImportColumnsStepProps {
  dataLabel: string
  rowCount: number
  onChangeData: () => void
  roles: readonly ColumnRole[]
  onRoleChange: (column: number, role: ColumnRole) => void
  previewRows: readonly (readonly string[])[]
  header: readonly string[] | null
}

const ROLES: readonly ColumnRole[] = ['first', 'second', 'skip']

export function ImportColumnsStep({ dataLabel, rowCount, onChangeData, roles, onRoleChange, previewRows, header }: ImportColumnsStepProps) {
  const t = useT()
  const titleId = useId()
  const roleItems = ROLES.map((role) => ({ value: role, label: t(`import.role.${role}`) }))

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div data-part="ftwo/row" className="flex flex-wrap items-center gap-4 rounded-3xl border border-border bg-surface-raised px-5 py-3.5 shadow-card-rest">
        <span data-part="ftwo/row/lic" aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-success/15 text-success">
          <FileSpreadsheetIcon className="size-5" />
        </span>
        <div data-part="ftwo/row/rb" className="flex min-w-0 flex-1 flex-col">
          <p className="truncate type-item text-foreground">{dataLabel}</p>
          <p className="type-meta tabular-nums text-muted-foreground">{t('import.fileMeta', { rows: rowCount, columns: roles.length })}</p>
        </div>
        <Button data-part="ftwo/row/btn" type="button" variant="link" onClick={onChangeData}>
          {t('import.changeFile')}
        </Button>
      </div>
      <section aria-labelledby={titleId} className="flex min-w-0 flex-col gap-3">
        <h2 data-part="ftwo/h3" id={titleId} className="type-item text-balance text-foreground">
          {t('import.columns.title')}
        </h2>
        <div className="min-w-0 overflow-hidden rounded-3xl border border-border bg-surface-raised shadow-card-rest">
          <Table data-part="ftwo/table" aria-labelledby={titleId}>
            <TableHeader>
              <TableRow data-part="ftwo/table/tr">
                {roles.map((role, column) => (
                  <TableHead key={column} data-part={`ftwo/table/tr/th${column === 0 ? '' : `-${column + 1}`}`} scope="col" className="min-w-36 px-2 py-2.5 align-bottom">
                    {header === null ? null : <span className="mb-1 block truncate px-1.5 type-meta text-muted-foreground">{header[column] ?? ''}</span>}
                    <Select items={roleItems} value={role} onValueChange={(next: ColumnRole | null) => onRoleChange(column, next ?? 'skip')}>
                      <SelectTrigger size="sm" aria-label={t('import.columns.role', { n: column + 1 })} className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {roleItems.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {previewRows.map((row, index) => (
                <TableRow key={index} data-part={`ftwo/table/tr-${index + 2}`}>
                  {roles.map((role, column) => (
                    <TableCell key={column} data-part={`ftwo/table/tr-${index + 2}/td${column === 0 ? '' : `-${column + 1}`}`} className="whitespace-normal">
                      <span data-skip={role === 'skip' || undefined} className="block text-balance text-foreground data-skip:text-muted-foreground">
                        {row[column] ?? ''}
                      </span>
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  )
}

export interface ImportColumnOptionsProps {
  hasHeader: boolean
  onHasHeaderChange: (next: boolean) => void
  hierarchyFound: boolean
  hierarchyMode: boolean
  onHierarchyModeChange: (next: boolean) => void
}

function SwitchRow({ part, title, hint, checked, onCheckedChange }: { part: string; title: string; hint?: string; checked: boolean; onCheckedChange: (next: boolean) => void }) {
  const labelId = useId()
  return (
    <div data-part={part} className="flex items-center justify-between gap-4 border-b border-border py-4 first:pt-0">
      <span className="flex min-w-0 flex-col gap-0.5">
        <span id={labelId} className="type-label text-pretty text-foreground">
          {title}
        </span>
        {hint === undefined ? null : <span className="type-meta text-pretty text-muted-foreground">{hint}</span>}
      </span>
      <Switch aria-labelledby={labelId} checked={checked} onCheckedChange={(next) => onCheckedChange(next)} />
    </div>
  )
}

export function ImportColumnOptions({ hasHeader, onHasHeaderChange, hierarchyFound, hierarchyMode, onHierarchyModeChange }: ImportColumnOptionsProps) {
  const t = useT()
  return (
    <div className="flex flex-col">
      {hierarchyFound ? <SwitchRow part="ftwo/fstack/row-2" title={t('import.hierarchy.mode')} checked={hierarchyMode} onCheckedChange={onHierarchyModeChange} /> : null}
      {hierarchyMode ? null : <SwitchRow part="ftwo/fstack/row" title={t('import.header')} hint={t('import.headerHint')} checked={hasHeader} onCheckedChange={onHasHeaderChange} />}
    </div>
  )
}
