import { EllipsisIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { cn } from '@/shared/lib/utils'

export interface DataTableRowMenuProps {
  label: string
  children: ReactNode
  disabled?: boolean
  className?: string
}

export function DataTableRowMenu({ label, children, disabled = false, className }: DataTableRowMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger data-slot="data-table-row-menu" render={<Button variant="ghost" size="icon" aria-label={label} disabled={disabled} className={cn('shrink-0', className)} />}>
        <EllipsisIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>{children}</DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
