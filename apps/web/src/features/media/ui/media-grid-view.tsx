import { FileAudioIcon, FileIcon, ImageIcon, RotateCcwIcon, WifiOffIcon } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { formatBytes } from '@/shared/lib/format-bytes'
import { cn } from '@/shared/lib/utils'
import { SectionSurface, type DataTableStatus } from '@/shared/ui'

import type { MediaAsset } from '../data/media-admin'

import { MediaInlineAudio } from './media-inline-audio'

export interface MediaGridViewProps {
  status: DataTableStatus
  rows: readonly MediaAsset[]
  refreshing: boolean
  selectedIds: ReadonlySet<string>
  onSelectedChange: (next: ReadonlySet<string>) => void
  activeAudioId: string | null
  onActivateAudio: (id: string | null) => void
  resolveUrl: (id: string, options?: { force?: boolean }) => Promise<string>
  renderStatus: (asset: MediaAsset) => ReactNode
  renderUsage: (asset: MediaAsset) => ReactNode
  renderMenu: (asset: MediaAsset) => ReactNode
  moduleLabel: (asset: MediaAsset) => string
  emptyLabel: string
  errorLabel: string
  onRetry: () => void
}

function ImageThumbnail({ asset, resolveUrl }: { asset: MediaAsset; resolveUrl: (id: string) => Promise<string> }) {
  const [src, setSrc] = useState<string | null>(null)
  const [errored, setErrored] = useState(false)

  useEffect(() => {
    let active = true
    void resolveUrl(asset.id).then(
      (url) => {
        if (active) setSrc(url)
      },
      () => {
        if (active) setErrored(true)
      },
    )
    return () => {
      active = false
    }
  }, [asset.id, resolveUrl])

  if (src === null || errored) {
    return (
      <div className="flex h-full w-full items-center justify-center text-muted-foreground">
        <ImageIcon aria-hidden="true" className="size-8" />
      </div>
    )
  }
  return <img src={src} alt={asset.originalName} loading="lazy" onError={() => setErrored(true)} className="h-full w-full object-cover" />
}

const SKELETON_CARDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']

export function MediaGridView({
  status,
  rows,
  refreshing,
  selectedIds,
  onSelectedChange,
  activeAudioId,
  onActivateAudio,
  resolveUrl,
  renderStatus,
  renderUsage,
  renderMenu,
  moduleLabel,
  emptyLabel,
  errorLabel,
  onRetry,
}: MediaGridViewProps) {
  const t = useT()

  if (status === 'loading') {
    return (
      <div role="status" aria-label={t('common.loading')} className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {SKELETON_CARDS.map((key) => (
          <Skeleton key={key} className="aspect-4/3" />
        ))}
      </div>
    )
  }

  if (status === 'error' || status === 'offline') {
    return (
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
    )
  }

  if (rows.length === 0) {
    return (
      <SectionSurface surface="outlined" className="px-5 py-10 text-center">
        <p className="text-pretty type-body text-muted-foreground">{emptyLabel}</p>
      </SectionSurface>
    )
  }

  const toggleSelect = (id: string, checked: boolean) => {
    const next = new Set(selectedIds)
    if (checked) next.add(id)
    else next.delete(id)
    onSelectedChange(next)
  }

  return (
    <ul
      aria-label={t('admin.media.title')}
      aria-busy={refreshing || undefined}
      className={cn('grid items-stretch grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 motion-safe:transition-opacity', refreshing && 'opacity-60')}
    >
      {rows.map((asset) => {
        const picked = selectedIds.has(asset.id)
        return (
          <li key={asset.id} className="@container flex min-w-0 flex-col">
            <SectionSurface
              as="article"
              density="flush"
              radius="lg"
              data-selected={picked ? '' : undefined}
              className={cn(
                'flex min-w-0 flex-1 flex-col overflow-hidden motion-safe:transition-colors',
                picked && 'border-primary bg-accent/40',
              )}
            >
            <div className="relative aspect-4/3 w-full overflow-hidden border-b border-border bg-muted">
              {asset.kind === 'image' ? (
                <ImageThumbnail key={asset.id} asset={asset} resolveUrl={resolveUrl} />
              ) : asset.kind === 'audio' ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-3 text-muted-foreground">
                  <FileAudioIcon aria-hidden="true" className="size-8" />
                  <MediaInlineAudio
                    assetId={asset.id}
                    name={asset.originalName}
                    activeId={activeAudioId}
                    onActivate={onActivateAudio}
                    resolveUrl={resolveUrl}
                  />
                </div>
              ) : (
                <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                  <FileIcon aria-hidden="true" className="size-8" />
                </div>
              )}
              <div className="absolute top-2 left-2 rounded-lg bg-surface-raised/90 p-1">
                <Checkbox
                  aria-label={t('common.table.selectRow', { name: asset.originalName })}
                  checked={picked}
                  disabled={asset.published}
                  onCheckedChange={(checked: boolean) => toggleSelect(asset.id, checked)}
                />
              </div>
              <div className="absolute top-2 right-2">{renderMenu(asset)}</div>
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3">
              <span data-free-name="" className="truncate type-label text-foreground" title={asset.originalName}>
                {asset.originalName}
              </span>
              <span className="truncate type-meta text-muted-foreground">
                {[moduleLabel(asset), formatBytes(asset.sizeBytes)].join(' · ')}
              </span>
              <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
                {renderStatus(asset)}
                {renderUsage(asset)}
              </div>
            </div>
            </SectionSurface>
          </li>
        )
      })}
    </ul>
  )
}
