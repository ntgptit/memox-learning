import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon, RotateCcwIcon, WifiOffIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useT } from '@/shared/hooks/use-t'
import type { TableSort } from '@/shared/lib/table-state'
import { cn } from '@/shared/lib/utils'

export interface DataTableColumn<Row> {
  id: string
  header: string
  cell: (row: Row) => ReactNode
  sortKey?: string
  align?: 'start' | 'end'
  minWidth?: 'xl'
}

function columnVisibility<Row>(column: DataTableColumn<Row>, sort: TableSort | undefined): string | undefined {
  if (column.minWidth === undefined) return undefined
  if (column.sortKey !== undefined && sort?.key === column.sortKey) return undefined
  return 'hidden xl:table-cell'
}

export interface DataTableSelection<Row> {
  selected: ReadonlySet<string>
  onSelectedChange: (selected: ReadonlySet<string>) => void
  rowLabel: (row: Row) => string
  canSelect?: (row: Row) => boolean
}

export type DataTableStatus = 'loading' | 'error' | 'offline' | 'ready'

export type DataTableDensity = 'standard' | 'compact'

export interface DataTableProps<Row> {
  label: string
  columns: readonly DataTableColumn<Row>[]
  rows: readonly Row[]
  rowKey: (row: Row) => string
  phoneRow: (row: Row, sort: TableSort | undefined) => ReactNode
  status: DataTableStatus
  refreshing?: boolean
  sort?: TableSort
  onSort?: (key: string) => void
  emptyLabel: string
  errorLabel: string
  onRetry: () => void
  selection?: DataTableSelection<Row>
  density?: DataTableDensity
  activeRowKey?: string | null
}

const SKELETON_ROWS = ['a', 'b', 'c', 'd', 'e']

function SortHead<Row>({ column, sort, onSort, compact }: { column: DataTableColumn<Row>; sort: TableSort | undefined; onSort: ((key: string) => void) | undefined; compact: boolean }) {
  const t = useT()
  const key = column.sortKey
  const end = column.align === 'end'
  const visibility = columnVisibility(column, sort)
  const height = compact ? 'min-h-10' : 'min-h-12'
  if (key === undefined || onSort === undefined) {
    return (
      <TableHead className={cn('sticky top-0 z-10 p-0', compact && 'h-10', end && 'text-right', visibility)}>
        <div className={cn('flex h-full items-center border-b border-border bg-muted', height, compact ? 'px-2.5' : 'px-3', end && 'justify-end')}>{column.header}</div>
      </TableHead>
    )
  }
  const active = sort?.key === key
  const Arrow = !active ? ArrowUpDownIcon : sort.dir === 'asc' ? ArrowUpIcon : ArrowDownIcon
  return (
    <TableHead aria-sort={!active ? 'none' : sort.dir === 'asc' ? 'ascending' : 'descending'} className={cn('sticky top-0 z-10 p-0', compact && 'h-10', end && 'text-right', visibility)}>
      <div className={cn('flex h-full items-center border-b border-border bg-muted px-1', height, end && 'justify-end')}>
        <Button variant="ghost" size="sm" onClick={() => onSort(key)} aria-label={t('common.table.sortBy', { label: column.header })}>
          {column.header}
          <Arrow data-icon="inline-end" aria-hidden="true" />
        </Button>
      </div>
    </TableHead>
  )
}

function RowBox<Row>({ row, rowKey, selection }: { row: Row; rowKey: (row: Row) => string; selection: DataTableSelection<Row> }) {
  const t = useT()
  const key = rowKey(row)
  return (
    <Checkbox
      aria-label={t('common.table.selectRow', { name: selection.rowLabel(row) })}
      checked={selection.selected.has(key)}
      disabled={selection.canSelect?.(row) === false}
      onCheckedChange={(checked: boolean) => {
        const next = new Set(selection.selected)
        if (checked) next.add(key)
        else next.delete(key)
        selection.onSelectedChange(next)
      }}
    />
  )
}

function PageBox<Row>({ rows, rowKey, selection }: { rows: readonly Row[]; rowKey: (row: Row) => string; selection: DataTableSelection<Row> }) {
  const t = useT()
  const keys = rows.filter((row) => selection.canSelect?.(row) !== false).map(rowKey)
  const ticked = keys.filter((key) => selection.selected.has(key)).length
  return (
    <Checkbox
      aria-label={t('common.table.selectAll')}
      checked={keys.length > 0 && ticked === keys.length}
      indeterminate={ticked > 0 && ticked < keys.length}
      disabled={keys.length === 0}
      onCheckedChange={(checked: boolean) => {
        const next = new Set(selection.selected)
        for (const key of keys) {
          if (checked) next.add(key)
          else next.delete(key)
        }
        selection.onSelectedChange(next)
      }}
    />
  )
}

export function DataTable<Row>({
  label,
  columns,
  rows,
  rowKey,
  phoneRow,
  status,
  refreshing = false,
  sort,
  onSort,
  emptyLabel,
  errorLabel,
  onRetry,
  selection,
  density = 'standard',
  activeRowKey,
}: DataTableProps<Row>) {
  const t = useT()
  const compact = density === 'compact'
  if (status === 'loading') {
    return (
      <div data-slot="data-table" data-density={density} role="status" aria-label={t('common.loading')} className="flex flex-col gap-2">
        {SKELETON_ROWS.map((key) => (
          <Skeleton key={key} className={compact ? 'h-10' : 'h-14'} />
        ))}
      </div>
    )
  }
  if (status === 'error' || status === 'offline') {
    return (
      <div data-slot="data-table" data-density={density}>
        <Alert variant={status === 'offline' ? 'default' : 'destructive'}>
          {status === 'offline' ? <WifiOffIcon aria-hidden="true" /> : null}
          <AlertTitle>{errorLabel}</AlertTitle>
          {status === 'offline' ? <AlertDescription>{t('common.table.offline')}</AlertDescription> : null}
          <AlertAction>
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {t('common.retry')}
            </Button>
          </AlertAction>
        </Alert>
      </div>
    )
  }
  if (rows.length === 0) return <p data-slot="data-table" data-density={density} className="rounded-3xl border border-dashed border-border bg-surface-raised/60 px-5 py-10 text-center text-pretty type-body text-muted-foreground">{emptyLabel}</p>
  return (
    <div data-slot="data-table" data-density={density} aria-busy={refreshing || undefined} className={cn('min-w-0 motion-safe:transition-opacity', refreshing && 'opacity-60')}>
      <ul aria-label={label} className="flex flex-col divide-y divide-border overflow-hidden rounded-3xl border border-border bg-surface-raised shadow-card-rest lg:hidden">
        {rows.map((row) => {
          const key = rowKey(row)
          const picked = selection?.selected.has(key) === true
          const active = activeRowKey != null && activeRowKey === key
          return (
            <li
              key={key}
              data-selected={picked ? '' : undefined}
              data-active={active ? '' : undefined}
              className={cn(
                'min-w-0 motion-safe:transition-colors',
                picked || active ? 'bg-accent' : 'hover:bg-chip',
                selection !== undefined && 'flex items-center',
              )}
            >
              {selection === undefined ? (
                phoneRow(row, sort)
              ) : (
                <>
                  <span className="flex shrink-0 items-center pr-3 pl-4">
                    <RowBox row={row} rowKey={rowKey} selection={selection} />
                  </span>
                  <div className="min-w-0 flex-1">{phoneRow(row, sort)}</div>
                </>
              )}
            </li>
          )
        })}
      </ul>
      <div
        className={cn(
          'hidden min-w-0 overflow-hidden border border-border bg-surface-raised shadow-card-rest lg:block *:overflow-auto',
          compact ? 'rounded-2xl *:max-h-200' : 'rounded-3xl *:max-h-144',
        )}
      >
        <Table aria-label={label}>
          <TableHeader>
            <TableRow>
              {selection === undefined ? null : (
                <TableHead className={cn('sticky top-0 z-10 w-14 min-w-14 p-0', compact && 'h-10')}>
                  <div className={cn('flex h-full items-center border-b border-border bg-muted pr-3 pl-3', compact ? 'min-h-10' : 'min-h-12')}>
                    <PageBox rows={rows} rowKey={rowKey} selection={selection} />
                  </div>
                </TableHead>
              )}
              {columns.map((column) => (
                <SortHead key={column.id} column={column} sort={sort} onSort={onSort} compact={compact} />
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const key = rowKey(row)
              const active = activeRowKey != null && activeRowKey === key
              return (
                <tr
                  key={key}
                  data-slot="table-row"
                  data-selected={selection?.selected.has(key) === true ? '' : undefined}
                  data-active={active ? '' : undefined}
                  className={cn(
                    'border-b border-border motion-safe:transition-colors hover:bg-chip has-aria-expanded:bg-chip data-selected:bg-accent data-active:bg-accent',
                    compact && 'h-10',
                  )}
                >
                  {selection === undefined ? null : (
                    <TableCell className={cn('w-14 min-w-14', compact && 'px-2.5 py-1.5')}>
                      <span className="flex pr-3">
                        <RowBox row={row} rowKey={rowKey} selection={selection} />
                      </span>
                    </TableCell>
                  )}
                  {columns.map((column) => (
                    <TableCell
                      key={column.id}
                      className={cn(compact && 'px-2.5 py-1.5', column.align === 'end' && 'text-right tabular-nums', columnVisibility(column, sort))}
                    >
                      {column.cell(row)}
                    </TableCell>
                  ))}
                </tr>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
