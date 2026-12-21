import { AlertTriangleIcon, BookOpenIcon, CloudOffIcon, FileTextIcon, RefreshCwIcon, SmartphoneIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/shared/lib/utils'

import type { SyncStatus } from './sync-status'

export interface SyncPopoverOfflineState {
  status: 'idle' | 'loading' | 'error' | 'ready'
  exams?: number
  ebooks?: number
}

export interface SyncStatusPopoverLabels {
  triggerLabel: string
  statusTitle: string
  statusDescription: string
  pendingLabel: string
  pendingCount: string
  offlineHeading: string
  offlineExamsLabel: string
  offlineExamsCount: string
  offlineEbooksLabel: string
  offlineEbooksCount: string
  offlineError: string
}

export interface SyncStatusPopoverProps {
  status: SyncStatus | undefined
  pendingChanges: number
  open: boolean
  onOpenChange: (open: boolean) => void
  offline: SyncPopoverOfflineState
  labels: SyncStatusPopoverLabels
  className?: string
}

const DOT_TONE: Readonly<Record<Exclude<SyncStatus, 'synced'>, string>> = {
  syncing: 'bg-link',
  offline: 'bg-pillar-award-foreground',
  localOnly: 'bg-muted-foreground',
  error: 'bg-destructive',
}

function StatusIcon({ status }: { status: Exclude<SyncStatus, 'synced'> }) {
  if (status === 'syncing') return <RefreshCwIcon aria-hidden="true" className="motion-safe:animate-spin" />
  if (status === 'offline') return <CloudOffIcon aria-hidden="true" />
  if (status === 'error') return <AlertTriangleIcon aria-hidden="true" className="text-destructive" />
  return <SmartphoneIcon aria-hidden="true" />
}

export function SyncStatusPopover({ status, pendingChanges, open, onOpenChange, offline, labels, className }: SyncStatusPopoverProps) {
  if (status === undefined || (status === 'synced' && pendingChanges <= 0)) return null
  const displayStatus: Exclude<SyncStatus, 'synced'> = status === 'synced' ? 'syncing' : status

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger render={<Button type="button" variant="quiet" size="icon" aria-label={labels.triggerLabel} className={cn('relative', className)} />}>
        <StatusIcon status={displayStatus} />
        <span aria-hidden="true" className={cn('absolute top-2 right-2 size-2 rounded-full ring-2 ring-background', DOT_TONE[displayStatus])} />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <PopoverHeader>
          <div className="flex items-center justify-between gap-2">
            <PopoverTitle>{labels.statusTitle}</PopoverTitle>
            <Badge variant={displayStatus === 'error' ? 'destructive' : displayStatus === 'syncing' ? 'accent' : 'secondary'}>{labels.pendingCount}</Badge>
          </div>
          <PopoverDescription>{labels.statusDescription}</PopoverDescription>
        </PopoverHeader>
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-secondary px-3 py-2.5">
          <span className="text-muted-foreground type-meta">{labels.pendingLabel}</span>
          <span className="type-label text-foreground tabular-nums">{labels.pendingCount}</span>
        </div>
        <Separator />
        <div className="flex flex-col gap-2.5">
          <p className="type-label text-muted-foreground">{labels.offlineHeading}</p>
          {offline.status === 'loading' || offline.status === 'idle' ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-4/5" />
            </div>
          ) : offline.status === 'error' ? (
            <p className="text-muted-foreground type-meta">{labels.offlineError}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              <li className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-foreground type-meta">
                  <FileTextIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                  {labels.offlineExamsLabel}
                </span>
                <span className="type-label text-foreground tabular-nums">{labels.offlineExamsCount}</span>
              </li>
              <li className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-foreground type-meta">
                  <BookOpenIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                  {labels.offlineEbooksLabel}
                </span>
                <span className="type-label text-foreground tabular-nums">{labels.offlineEbooksCount}</span>
              </li>
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
