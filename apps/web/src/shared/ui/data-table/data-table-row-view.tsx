import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useIsMobile } from '@/shared/hooks/use-mobile'
import { useT } from '@/shared/hooks/use-t'

export interface DataTableRowNavigation {
  hasPrev: boolean
  hasNext: boolean
  onPrev: () => void
  onNext: () => void
  prevLabel: string
  nextLabel: string
  positionLabel?: string
}

export interface DataTableRowViewProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  navigation?: DataTableRowNavigation
  headerAction?: ReactNode
  children: ReactNode
}

function RowViewControls({ navigation, headerAction }: { navigation?: DataTableRowNavigation; headerAction?: ReactNode }) {
  if (navigation === undefined && headerAction === undefined) return null
  return (
    <div className="flex flex-wrap items-center gap-2 pt-1">
      {navigation === undefined ? null : (
        <div className="flex items-center gap-1.5">
          <Button type="button" variant="outline" size="icon-sm" disabled={!navigation.hasPrev} onClick={navigation.onPrev} aria-label={navigation.prevLabel}>
            <ChevronLeftIcon aria-hidden="true" />
          </Button>
          <Button type="button" variant="outline" size="icon-sm" disabled={!navigation.hasNext} onClick={navigation.onNext} aria-label={navigation.nextLabel}>
            <ChevronRightIcon aria-hidden="true" />
          </Button>
          {navigation.positionLabel === undefined ? null : <span className="type-meta text-muted-foreground tabular-nums">{navigation.positionLabel}</span>}
        </div>
      )}
      {headerAction}
    </div>
  )
}

export function DataTableRowView({ open, onOpenChange, title, description, navigation, headerAction, children }: DataTableRowViewProps) {
  const t = useT()
  const phone = useIsMobile()
  if (phone) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent data-slot="data-table-row-view" side="bottom" closeLabel={t('common.close')}>
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
            {description === undefined ? null : <SheetDescription>{description}</SheetDescription>}
            <RowViewControls navigation={navigation} headerAction={headerAction} />
          </SheetHeader>
          <SheetBody className="overflow-y-auto">{children}</SheetBody>
        </SheetContent>
      </Sheet>
    )
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-slot="data-table-row-view" closeLabel={t('common.close')} className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description === undefined ? null : <DialogDescription>{description}</DialogDescription>}
          <RowViewControls navigation={navigation} headerAction={headerAction} />
        </DialogHeader>
        <DialogBody contentClassName="min-w-0">{children}</DialogBody>
      </DialogContent>
    </Dialog>
  )
}

export function DataTableRowFacts({ items }: { items: readonly { label: string; value: ReactNode }[] }) {
  return (
    <dl className="flex flex-col gap-4">
      {items.map((item) => (
        <div key={item.label} className="flex min-w-0 flex-col gap-0.5">
          <dt className="type-meta text-muted-foreground">{item.label}</dt>
          <dd className="min-w-0 type-body break-words text-foreground">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
