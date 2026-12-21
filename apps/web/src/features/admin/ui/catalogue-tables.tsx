import { Badge } from '@/components/ui/badge'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { useT } from '@/shared/hooks/use-t'
import { DataTable, DataTableRowMenu, type DataTableColumn, type DataTableStatus } from '@/shared/ui'

import type { CatalogueEntry, CatalogueLanguage } from '../domain/catalogue'

export function CatalogueStateBadge({ active }: { active: boolean }) {
  const t = useT()
  return active ? null : <Badge variant="secondary">{t('admin.catalogue.state.stopped')}</Badge>
}

function StateCell({ active }: { active: boolean }) {
  const t = useT()
  return active ? <span className="text-muted-foreground">{t('admin.catalogue.state.active')}</span> : <CatalogueStateBadge active={false} />
}

interface TableCommon {
  status: DataTableStatus
  onRetry: () => void
}

export interface LanguageRow {
  language: CatalogueLanguage
  label: string
}

export interface LanguageTableProps extends TableCommon {
  languages: readonly LanguageRow[]
  genderAbbreviations: ReadonlyMap<number, string>
  onEdit: (language: CatalogueLanguage) => void
  onEditGenders: (language: CatalogueLanguage) => void
}

export function CatalogueLanguageTable({ status, onRetry, languages, genderAbbreviations, onEdit, onEditGenders }: LanguageTableProps) {
  const t = useT()
  const gendersOf = ({ language }: LanguageRow) =>
    language.genderIds.length === 0 ? <span className="text-muted-foreground">{t('admin.catalogue.noGenders')}</span> : language.genderIds.map((id) => genderAbbreviations.get(id) ?? String(id)).join(', ')
  const menu = ({ language, label }: LanguageRow) => (
    <DataTableRowMenu label={t('admin.catalogue.actionsOf', { name: label })}>
      <DropdownMenuItem onClick={() => onEdit(language)}>{t('admin.catalogue.edit')}</DropdownMenuItem>
      <DropdownMenuItem onClick={() => onEditGenders(language)}>{t('admin.catalogue.editGenders')}</DropdownMenuItem>
    </DataTableRowMenu>
  )
  const native = ({ language }: LanguageRow) => (
    <span lang={language.code} dir={language.textDirection} className="self-start text-pretty type-meta text-muted-foreground">
      {language.nativeName}
    </span>
  )
  const columns: DataTableColumn<LanguageRow>[] = [
    {
      id: 'name',
      header: t('admin.catalogue.col.name'),
      cell: (row) => (
        <span className="flex min-w-32 flex-col gap-0.5 whitespace-normal">
          <span className="text-balance type-item text-foreground">{row.label}</span>
          {native(row)}
        </span>
      ),
    },
    { id: 'code', header: t('admin.catalogue.col.code'), cell: ({ language }) => <span className="text-muted-foreground">{language.code}</span> },
    { id: 'genders', header: t('admin.catalogue.col.genders'), cell: gendersOf },
    { id: 'usage', header: t('admin.catalogue.col.usage'), align: 'end', cell: ({ language }) => language.usage },
    { id: 'state', header: t('admin.catalogue.col.state'), cell: ({ language }) => <StateCell active={language.isActive} /> },
    { id: 'actions', header: t('common.table.actions'), align: 'end', cell: menu },
  ]
  return (
    <DataTable
      label={t('admin.catalogue.tab.languages')}
      density="compact"
      columns={columns}
      rows={languages}
      rowKey={({ language }) => String(language.id)}
      phoneRow={(row) => (
        <div className="flex min-w-0 items-center gap-3 py-2 pr-2 pl-4">
          <div className="flex min-w-0 flex-1 flex-col gap-1 py-1.5">
            <span className="text-pretty type-item text-foreground">{row.label}</span>
            {native(row)}
            <span className="text-pretty type-meta text-muted-foreground">{`${row.language.code} · ${t('admin.catalogue.usageCount', { count: row.language.usage })}`}</span>
            {row.language.isActive ? null : (
              <span className="flex">
                <CatalogueStateBadge active={false} />
              </span>
            )}
          </div>
          {menu(row)}
        </div>
      )}
      status={status}
      emptyLabel={t('admin.catalogue.empty')}
      errorLabel={t('admin.catalogue.loadFailed')}
      onRetry={onRetry}
    />
  )
}

export interface EntryTableProps extends TableCommon {
  label: string
  entries: readonly { entry: CatalogueEntry; label: string }[]
  onEdit: (entry: CatalogueEntry) => void
}

function otherLabel(entry: CatalogueEntry, shown: string): string {
  return entry.labelVi === shown ? entry.labelEn : entry.labelVi
}

export function CatalogueEntryTable({ status, onRetry, label, entries, onEdit }: EntryTableProps) {
  const t = useT()
  type Row = EntryTableProps['entries'][number]
  const menu = ({ entry, label: name }: Row) => (
    <DataTableRowMenu label={t('admin.catalogue.actionsOf', { name })}>
      <DropdownMenuItem onClick={() => onEdit(entry)}>{t('admin.catalogue.edit')}</DropdownMenuItem>
    </DataTableRowMenu>
  )
  const columns: DataTableColumn<Row>[] = [
    {
      id: 'label',
      header: t('admin.catalogue.col.label'),
      cell: (row) => (
        <span className="flex min-w-32 flex-col gap-0.5 whitespace-normal">
          <span className="text-balance type-item text-foreground">{row.label}</span>
          <span className="text-pretty type-meta text-muted-foreground">{otherLabel(row.entry, row.label)}</span>
        </span>
      ),
    },
    { id: 'code', header: t('admin.catalogue.col.code'), cell: ({ entry }) => <span className="text-muted-foreground">{entry.code}</span> },
    { id: 'abbreviation', header: t('admin.catalogue.col.abbreviation'), cell: ({ entry }) => entry.abbreviation },
    { id: 'usage', header: t('admin.catalogue.col.usage'), align: 'end', cell: ({ entry }) => entry.usage },
    { id: 'state', header: t('admin.catalogue.col.state'), cell: ({ entry }) => <StateCell active={entry.isActive} /> },
    { id: 'actions', header: t('common.table.actions'), align: 'end', cell: menu },
  ]
  return (
    <DataTable
      label={label}
      density="compact"
      columns={columns}
      rows={entries}
      rowKey={({ entry }) => String(entry.id)}
      phoneRow={(row) => (
        <div className="flex min-w-0 items-center gap-3 py-2 pr-2 pl-4">
          <div className="flex min-w-0 flex-1 flex-col gap-1 py-1.5">
            <span className="text-pretty type-item text-foreground">{row.label}</span>
            <span className="text-pretty type-meta text-muted-foreground">{`${row.entry.code} · ${row.entry.abbreviation} · ${t('admin.catalogue.usageCount', { count: row.entry.usage })}`}</span>
            {row.entry.isActive ? null : (
              <span className="flex">
                <CatalogueStateBadge active={false} />
              </span>
            )}
          </div>
          {menu(row)}
        </div>
      )}
      status={status}
      emptyLabel={t('admin.catalogue.empty')}
      errorLabel={t('admin.catalogue.loadFailed')}
      onRetry={onRetry}
    />
  )
}
