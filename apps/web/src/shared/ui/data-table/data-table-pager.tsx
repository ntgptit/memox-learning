import { ChevronLeftIcon, ChevronRightIcon, ChevronsLeftIcon, ChevronsRightIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useT } from '@/shared/hooks/use-t'
import { TABLE_PAGE_SIZES, tablePageCount } from '@/shared/lib/table-state'

export interface DataTablePagerProps {
  page: number
  size: number
  total: number
  noun: string
  onPageChange: (page: number) => void
  onSizeChange: (size: number) => void
}

export function DataTablePager({ page, size, total, noun, onPageChange, onSizeChange }: DataTablePagerProps) {
  const t = useT()
  const { formatNumber } = useIntl()
  const pages = tablePageCount(total, size)
  const from = total === 0 ? 0 : (page - 1) * size + 1
  const to = Math.min(total, page * size)
  const range = total === 0 ? t('common.table.none', { noun }) : t('common.table.range', { from: formatNumber(from), to: formatNumber(to), total: formatNumber(total), noun })
  const sizes = TABLE_PAGE_SIZES.map((value) => ({ value: String(value), label: String(value) }))
  return (
    <nav data-slot="data-table-pager" aria-label={t('common.table.pagination')} className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <p aria-live="polite" className="type-meta text-muted-foreground tabular-nums">
        {range}
      </p>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-2">
          <span id="data-table-size" className="type-meta text-muted-foreground">
            {t('common.table.rowsPerPage')}
          </span>
          <Select items={sizes} value={String(size)} onValueChange={(value: string | null) => value !== null && onSizeChange(Number(value))}>
            <SelectTrigger size="sm" aria-labelledby="data-table-size">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {sizes.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <div className="flex min-w-0 flex-col items-start gap-2 sm:flex-row sm:items-center">
          <span className="type-meta text-muted-foreground tabular-nums sm:px-0.5 sm:whitespace-nowrap">
            {t('common.table.pageOf', { page: formatNumber(page), pages: formatNumber(pages) })}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon-sm" aria-label={t('common.table.firstPage')} disabled={page <= 1} onClick={() => onPageChange(1)}>
              <ChevronsLeftIcon aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label={t('common.table.previousPage')} disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
              <ChevronLeftIcon aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label={t('common.table.nextPage')} disabled={page >= pages} onClick={() => onPageChange(page + 1)}>
              <ChevronRightIcon aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label={t('common.table.lastPage')} disabled={page >= pages} onClick={() => onPageChange(pages)}>
              <ChevronsRightIcon aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </nav>
  )
}
