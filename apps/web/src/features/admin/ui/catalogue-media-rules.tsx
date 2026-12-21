import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { useT } from '@/shared/hooks/use-t'
import { DataTable, DataTableRowMenu, type DataTableColumn, type DataTableStatus } from '@/shared/ui'

import type { CatalogueMediaRule } from '../domain/catalogue'

export interface MediaRuleRow {
  rule: CatalogueMediaRule
  limit: string
}

export interface MediaRulesTableProps {
  status: DataTableStatus
  onRetry: () => void
  rules: readonly MediaRuleRow[]
  onEdit: (rule: CatalogueMediaRule) => void
  onDelete: (rule: CatalogueMediaRule) => void
}

export function CatalogueMediaRulesTable({ status, onRetry, rules, onEdit, onDelete }: MediaRulesTableProps) {
  const t = useT()
  const menu = ({ rule }: MediaRuleRow) => (
    <DataTableRowMenu label={t('admin.catalogue.actionsOf', { name: rule.mimeType })}>
      <DropdownMenuItem onClick={() => onEdit(rule)}>{t('admin.catalogue.media.edit')}</DropdownMenuItem>
      {rule.usage === 0 ? (
        <DropdownMenuItem variant="destructive" onClick={() => onDelete(rule)}>
          {t('admin.catalogue.media.delete')}
        </DropdownMenuItem>
      ) : null}
    </DataTableRowMenu>
  )
  const columns: DataTableColumn<MediaRuleRow>[] = [
    { id: 'mime', header: t('admin.catalogue.col.mimeType'), cell: ({ rule }) => <span className="break-all type-item text-foreground">{rule.mimeType}</span> },
    { id: 'kind', header: t('admin.catalogue.col.kind'), cell: ({ rule }) => t(`admin.catalogue.mediaKind.${rule.kind}`) },
    { id: 'extension', header: t('admin.catalogue.col.extension'), cell: ({ rule }) => <span className="text-muted-foreground">{rule.extension}</span> },
    { id: 'format', header: t('admin.catalogue.col.format'), cell: ({ rule }) => <span className="text-muted-foreground">{rule.sniffFormat}</span> },
    { id: 'limit', header: t('admin.catalogue.col.limit'), align: 'end', cell: ({ limit }) => limit },
    { id: 'usage', header: t('admin.catalogue.col.usage'), align: 'end', cell: ({ rule }) => rule.usage },
    { id: 'actions', header: t('common.table.actions'), align: 'end', cell: menu },
  ]
  return (
    <DataTable
      label={t('admin.catalogue.tab.media')}
      density="compact"
      columns={columns}
      rows={rules}
      rowKey={({ rule }) => rule.mimeType}
      phoneRow={(row) => (
        <div className="flex min-w-0 items-center gap-3 py-2 pr-2 pl-4">
          <div className="flex min-w-0 flex-1 flex-col gap-1 py-1.5">
            <span className="break-all type-item text-foreground">{row.rule.mimeType}</span>
            <span className="text-pretty type-meta text-muted-foreground">{`${t(`admin.catalogue.mediaKind.${row.rule.kind}`)} · ${row.limit} · ${t('admin.catalogue.usageCount', { count: row.rule.usage })}`}</span>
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
