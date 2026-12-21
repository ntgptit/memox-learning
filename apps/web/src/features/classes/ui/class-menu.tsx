import { EllipsisIcon, type LucideIcon } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'

export interface ClassMenuEntry {
  icon: LucideIcon
  label: string
  onSelect: () => void
  destructive?: boolean
}

export interface ClassMenuProps {
  label: string
  entries: readonly ClassMenuEntry[]
  part?: string
}

export function ClassMenu({ label, entries, part }: ClassMenuProps) {
  const t = useT()
  const desktop = useFormFactor() === 'desktop'
  const [open, setOpen] = useState(false)
  const trigger = <Button data-part={part} variant="outline" size="icon" aria-label={label} />
  if (desktop) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger render={trigger}>
          <EllipsisIcon aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuGroup>
            {entries.map((entry) => (
              <DropdownMenuItem key={entry.label} variant={entry.destructive ? 'destructive' : 'default'} onClick={entry.onSelect}>
                <entry.icon aria-hidden="true" />
                {entry.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={trigger}>
        <EllipsisIcon aria-hidden="true" />
      </SheetTrigger>
      <SheetContent side="bottom" closeLabel={t('common.close')}>
        <SheetHeader>
          <SheetTitle>{label}</SheetTitle>
        </SheetHeader>
        <div className="flex flex-col px-4 pb-4">
          {entries.map((entry) => (
            <Button
              key={entry.label}
              variant={entry.destructive ? 'destructive' : 'quiet'}
              className="w-full justify-start"
              onClick={() => {
                setOpen(false)
                entry.onSelect()
              }}
            >
              <entry.icon data-icon="inline-start" aria-hidden="true" />
              <span className="truncate">{entry.label}</span>
            </Button>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  )
}
