import { ChevronRightIcon, EllipsisIcon, SearchIcon, UserMinusIcon, XIcon } from 'lucide-react'
import { useId, useState } from 'react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import { SectionSurface } from '@/shared/ui'

import { SectionError } from './teach-class-assignments'
import type { TeachMemberRow } from './teach-class-types'

const nth = (base: string, index: number) => (index === 0 ? base : `${base}-${index + 1}`)
const STUDENTS_SHOWN = 5

function normalizeSearch(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}

function MemberLine({ row, part, onRemove, removable }: { row: TeachMemberRow; part: string; onRemove: () => void; removable: boolean }) {
  const t = useT()
  return (
    <li data-part={part} className="flex min-w-0 items-center gap-3 py-3">
      <Avatar size="lg" aria-hidden="true">
        <AvatarFallback>{row.initials}</AvatarFallback>
      </Avatar>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate type-item text-foreground">{row.name}</span>
        <span className="type-meta text-muted-foreground">{t('class.detail.joined', { date: row.joinedOn })}</span>
      </span>
      {removable ? (
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="quiet" size="icon" aria-label={t('class.member.menu', { name: row.name })} />}>
            <EllipsisIcon aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              <DropdownMenuItem variant="destructive" onClick={onRemove}>
                <UserMinusIcon aria-hidden="true" />
                {t('class.member.remove')}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </li>
  )
}

export function TeachClassMembers(props: {
  members: { status: 'loading' | 'error' | 'ready'; rows: readonly TeachMemberRow[]; onRetry: () => void }
  showList: boolean
  onShowListChange: (show: boolean) => void
  archived: boolean
  onRemove: (row: TeachMemberRow) => void
  className?: string
}) {
  const t = useT()
  const [all, setAll] = useState(false)
  const [query, setQuery] = useState('')
  const { members, showList, onShowListChange, archived, onRemove, className } = props
  const listLabel = useId()
  const showSearch = members.status === 'ready' && members.rows.length > STUDENTS_SHOWN
  const normalizedQuery = showSearch ? normalizeSearch(query) : ''
  const searching = normalizedQuery !== ''
  const rows = searching
    ? members.rows.filter((row) => normalizeSearch(row.name).includes(normalizedQuery))
    : all
      ? members.rows
      : members.rows.slice(0, STUDENTS_SHOWN)
  return (
    <SectionSurface as="section" aria-labelledby="teach-class-students" className={cn('p-5 md:p-6', className)}>
      <div className="flex min-w-0 flex-col gap-4">
        <div data-part="sec-2/sh" className="flex flex-col gap-2">
        <h2 id="teach-class-students" data-part="sec-2/sh/h2" className="flex min-h-11 items-center type-heading text-foreground">{t('class.detail.students', { count: members.rows.length })}</h2>
        <div data-part="sec-2/sh/switch" className="flex items-center justify-between gap-4">
          <span className="flex min-w-0 flex-col gap-0.5">
            <span id={listLabel} className="type-label text-foreground">{t('class.detail.listSwitch')}</span>
            <span aria-label={t('class.detail.listHint')} className="text-pretty type-meta text-muted-foreground">{glueLastWord(t('class.detail.listHint'))}</span>
          </span>
          <Switch aria-labelledby={listLabel} checked={showList} disabled={archived} onCheckedChange={(next) => onShowListChange(next)} />
        </div>
      </div>
      {showSearch ? (
        <div role="search" className="border-t border-border pt-4">
          <InputGroup size="compact">
            <InputGroupAddon>
              <SearchIcon aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              type="text"
              enterKeyHint="search"
              aria-label={t('class.detail.searchStudentsLabel')}
              placeholder={t('class.detail.searchStudents')}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query === '' ? null : (
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-sm" aria-label={t('common.table.clearSearch')} onClick={() => setQuery('')}>
                  <XIcon aria-hidden="true" />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
        </div>
      ) : null}
      {members.status === 'loading' ? (
        <Skeleton className="h-18" />
      ) : members.status === 'error' ? (
        <SectionError title={t('class.teach.errorTitle')} onRetry={members.onRetry} />
      ) : members.rows.length === 0 ? (
        <p className="border-t border-border pt-4 type-body text-muted-foreground">{t('class.detail.noStudents')}</p>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-start gap-3 border-t border-border pt-4">
          <p className="type-body text-muted-foreground">{t('class.detail.noMatchStudents')}</p>
          <Button variant="outline" size="sm" onClick={() => setQuery('')}>
            {t('class.mine.filterReset')}
          </Button>
        </div>
      ) : (
        <>
          <ul data-part="sec-2/rows" className="flex flex-col divide-y divide-border border-t border-border">
            {rows.map((row, index) => (
              <MemberLine key={row.userId} row={row} part={`sec-2/rows/${nth('row', index)}`} removable={!archived} onRemove={() => onRemove(row)} />
            ))}
          </ul>
          {searching || all || members.rows.length <= STUDENTS_SHOWN ? null : (
            <Button variant="link" className="self-start" onClick={() => setAll(true)}>
              {t('class.detail.allStudents', { count: members.rows.length })}
              <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
            </Button>
          )}
        </>
      )}
      </div>
    </SectionSurface>
  )
}
