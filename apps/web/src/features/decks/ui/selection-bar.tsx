import { EllipsisVerticalIcon, XIcon } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useT } from '@/shared/hooks/use-t'

export interface SelectionBarProps {
  label: string
  countText: string
  allSelected: boolean
  onDone: () => void
  onSelectAll: () => void
  onClear: () => void
  actions: ReactNode
  more?: ReactNode
  moreTitle?: string
}

const OPEN_OVERLAY =
  '[role="dialog"], [role="alertdialog"], [role="menu"], [data-slot="sheet-content"][data-open], [data-slot="dropdown-menu-content"][data-open], [data-slot="popover-content"][data-open]'

export function SelectionBar({ label, countText, allSelected, onDone, onSelectAll, onClear, actions, more, moreTitle }: SelectionBarProps) {
  const t = useT()
  useEffect(() => {
    const leave = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.repeat || event.isComposing) return
      if (document.querySelector(OPEN_OVERLAY) !== null) return
      onDone()
    }
    document.addEventListener('keydown', leave)
    return () => document.removeEventListener('keydown', leave)
  }, [onDone])
  return (
    <div className="sticky bottom-above-tabs -mx-1 pt-2 md:bottom-6">
      <div
        role="toolbar"
        aria-label={label}
        className="flex flex-wrap items-center gap-x-2 gap-y-2 rounded-4xl border border-border bg-surface-raised px-2.5 py-2 shadow-popover-elevated motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 md:flex-nowrap md:gap-3 md:px-3.5"
      >
        <Button variant="quiet" size="icon" aria-label={t('selection.done')} onClick={onDone}>
          <XIcon />
        </Button>
        <p aria-live="polite" className="min-w-0 flex-1 text-balance type-label tabular-nums text-foreground">
          {countText}
        </p>
        <Button variant="ghost" size="sm" onClick={allSelected ? onClear : onSelectAll}>
          {t(allSelected ? 'selection.clear' : 'selection.selectAll')}
        </Button>
        <div className="flex shrink-0 items-center gap-2 max-md:w-full max-md:justify-end">
          {actions}
          {more === undefined ? null : (
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label={t('deck.select.menu')} />}>
                <EllipsisVerticalIcon />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" side="top" className="w-60">
                <DropdownMenuGroup>
                  {moreTitle === undefined ? null : <DropdownMenuLabel>{moreTitle}</DropdownMenuLabel>}
                  {more}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </div>
  )
}
