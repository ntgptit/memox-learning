import { ListFilterIcon, SearchIcon, XIcon } from 'lucide-react'
import { createContext, useContext, useId, useState, type FormEvent, type ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetBody, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useT } from '@/shared/hooks/use-t'
import type { TableSort } from '@/shared/lib/table-state'
import { cn } from '@/shared/lib/utils'

const Placement = createContext<'inline' | 'sheet'>('inline')

export interface DataTableToolbarProps {
  search: ReactNode
  children?: ReactNode
  activeCount: number
  onClear?: () => void
}

export function DataTableToolbar({ search, children, activeCount, onClear }: DataTableToolbarProps) {
  const t = useT()
  const clear =
    onClear === undefined ? null : (
      <Button variant="ghost" onClick={onClear}>
        <XIcon data-icon="inline-start" aria-hidden="true" />
        {t('common.table.clear')}
      </Button>
    )
  return (
    <div data-slot="data-table-toolbar" data-filter-bar="" role="search" className="flex min-w-0 flex-wrap items-center gap-2 md:gap-3">
      <div className="min-w-0 flex-1 basis-40 lg:max-w-md">{search}</div>
      {children === undefined ? null : (
      <Sheet>
        <SheetTrigger
          render={<Button variant="outline" className="md:hidden" aria-label={activeCount === 0 ? t('common.table.filtersAndSort') : t('common.table.filtersAndSortOn', { count: activeCount })} />}
        >
          <ListFilterIcon data-icon="inline-start" aria-hidden="true" />
          {t('common.table.filters')}
          {activeCount === 0 ? null : <Badge variant="secondary">{activeCount}</Badge>}
        </SheetTrigger>
        <SheetContent side="bottom" closeLabel={t('common.table.done')}>
          <SheetHeader>
            <SheetTitle>{t('common.table.filtersAndSort')}</SheetTitle>
            <SheetDescription>{t('common.table.filtersHint')}</SheetDescription>
          </SheetHeader>
          <SheetBody className="gap-6">
            <Placement value="sheet">{children}</Placement>
          </SheetBody>
          <SheetFooter>
            {onClear === undefined ? null : (
              <Button variant="outline" onClick={onClear}>
                {t('common.table.clear')}
              </Button>
            )}
            <SheetClose render={<Button />}>{t('common.table.done')}</SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      )}
      <div className="hidden md:contents">
        <Placement value="inline">{children}</Placement>
        {clear}
      </div>
    </div>
  )
}

export function DataTableSearch({ value, label, onSearch }: { value: string; label: string; onSearch: (text: string) => void }) {
  const t = useT()
  const [draft, setDraft] = useState(value)
  const [shown, setShown] = useState(value)
  if (shown !== value) {
    setShown(value)
    setDraft(value)
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSearch(draft.trim())
  }
  return (
    <form onSubmit={submit} className="min-w-0">
      <InputGroup size="compact">
        <InputGroupAddon>
          <SearchIcon aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput type="search" aria-label={label} placeholder={t('common.table.searchPlaceholder')} value={draft} onChange={(event) => setDraft(event.target.value)} enterKeyHint="search" />
        {draft === '' ? null : (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-sm"
              aria-label={t('common.table.clearSearch')}
              onClick={() => {
                setDraft('')
                onSearch('')
              }}
            >
              <XIcon aria-hidden="true" />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>
    </form>
  )
}

export interface DataTableFilterItem {
  value: string | null
  label: string
}

function ToolbarSelect({ label, value, items, onChange, className }: { label: string; value: string | null; items: readonly DataTableFilterItem[]; onChange: (value: string | null) => void; className?: string }) {
  const placement = useContext(Placement)
  const id = useId()
  const select = (
    <Select items={items} value={value} onValueChange={(next: string | null) => onChange(next)}>
      <SelectTrigger id={id} size="sm" aria-label={placement === 'inline' ? label : undefined} className={cn(placement === 'sheet' ? 'w-full' : 'w-auto min-w-44 max-w-full', placement === 'inline' && className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.value ?? 'all'} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
  if (placement === 'inline') return select
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {select}
    </Field>
  )
}

export function DataTableFilter({ label, value, items, onChange }: { label: string; value: string | null; items: readonly DataTableFilterItem[]; onChange: (value: string | null) => void }) {
  return <ToolbarSelect label={label} value={value} items={items} onChange={onChange} />
}

export function DataTableSort({ columns, sort, onSortChange }: { columns: readonly { key: string; label: string }[]; sort: TableSort; onSortChange: (sort: TableSort) => void }) {
  const t = useT()
  const items = columns.flatMap((column) => [
    { value: `${column.key}.asc`, label: t('common.table.sortOption', { label: column.label, arrow: '↑' }) },
    { value: `${column.key}.desc`, label: t('common.table.sortOption', { label: column.label, arrow: '↓' }) },
  ])
  return (
    <ToolbarSelect
      label={t('common.table.sort')}
      value={`${sort.key}.${sort.dir}`}
      items={items}
      className="lg:hidden"
      onChange={(value) => {
        if (value === null) return
        const cut = value.lastIndexOf('.')
        onSortChange({ key: value.slice(0, cut), dir: value.slice(cut + 1) === 'asc' ? 'asc' : 'desc' })
      }}
    />
  )
}
