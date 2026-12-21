import { useCallback, useRef, useState } from 'react'

import { useContentRun } from '@/features/content'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useServerList } from '@/infrastructure/supabase/use-server-list'
import { errorCode } from '@/shared/errors/error-code'
import { useAdminTable } from '@/shared/hooks/use-admin-table'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import type { TableState } from '@/shared/lib/table-state'
import { createLogger } from '@/shared/logging/logger'

import {
  deleteMedia,
  getMediaAssetUsages,
  listMediaContextEntities,
  listMediaPage,
  listMediaRules,
  MediaRequestError,
  publishMedia,
  publishMediaBatch,
  readMediaUrl,
  readMediaUrlGrant,
  unpublishMedia,
  updateMediaAssetContext,
  uploadMedia,
  type MediaAsset,
} from '../data/media-admin'
import { MAX_UPLOAD_CONCURRENCY, MEDIA_MODULES, parseEntityFilter, runBoundedQueue, type MediaModule, type MediaUploadContext } from '../domain/media-context'
import { mediaFailureMessage } from '../domain/media-failure'
import { MEDIA_TABLE } from '../domain/media-table'
import { BatchPublishMediaDialog, DeleteMediaDialog, MediaUploadDialog, PublishMediaDialog, ReclassifyMediaDialog } from '../ui/media-dialogs'
import { MediaRowView, type UsagesReadState } from '../ui/media-row-view'
import { MediaView } from '../ui/media-view'

const log = createLogger('admin-media')

function readMedia(state: TableState) {
  const client = getSupabaseClient()
  if (client === null) return Promise.reject(new Error('no Supabase client'))
  return listMediaPage(client, state)
}

const URL_EXPIRY_BUFFER_MS = 15_000

interface CachedUrlEntry {
  promise: Promise<string>
  expiresAtMs: number | null
}

type Open =
  | { kind: 'upload' }
  | { kind: 'batch-publish' }
  | { kind: 'view' | 'reclassify' | 'publish' | 'delete'; asset: MediaAsset }
  | null

const codeOf = (error: unknown) => (error instanceof MediaRequestError ? error.code : errorCode(error))

function defaultContextFromFilters(filters: Readonly<Record<string, string>>): MediaUploadContext | null {
  const rawModule = filters.module
  if (rawModule === undefined || !(MEDIA_MODULES as readonly string[]).includes(rawModule)) return null
  const module = rawModule as MediaModule
  const entity = parseEntityFilter(filters.entity)
  return entity === null ? { module } : { module, entityType: entity.entityType, entityId: entity.entityId }
}

function assetContext(asset: MediaAsset): MediaUploadContext | null {
  if (asset.module === null) return null
  return asset.contextEntityType !== null && asset.contextEntityId !== null
    ? { module: asset.module, entityType: asset.contextEntityType, entityId: asset.contextEntityId }
    : { module: asset.module }
}

export function MediaScreen() {
  const t = useT()
  const toast = useToast()
  const table = useAdminTable(MEDIA_TABLE, readMedia, log)
  const rules = useServerList(listMediaRules)
  const entities = useServerList(listMediaContextEntities)
  const online = useOnlineStatus()
  const [open, setOpen] = useState<Open>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set())
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null)
  const [usages, setUsages] = useState<UsagesReadState>({ status: 'loading' })
  const urlCache = useRef(new Map<string, CachedUrlEntry>())
  const invalidateUrls = useCallback((ids?: readonly string[]) => {
    if (ids === undefined) {
      urlCache.current.clear()
      return
    }
    for (const id of ids) urlCache.current.delete(id)
  }, [])
  const resolveUrl = useCallback((id: string, options?: { force?: boolean }) => {
    if (options?.force !== true) {
      const cached = urlCache.current.get(id)
      if (cached !== undefined && (cached.expiresAtMs === null || Date.now() < cached.expiresAtMs - URL_EXPIRY_BUFFER_MS)) {
        return cached.promise
      }
    }
    urlCache.current.delete(id)
    const client = getSupabaseClient()
    if (client === null) return Promise.reject(new Error('no Supabase client'))
    const entry: CachedUrlEntry = {
      expiresAtMs: null,
      promise: Promise.resolve(''),
    }
    entry.promise = readMediaUrlGrant(client, id)
      .then((grant) => {
        const parsed = grant.expiresAt === null ? null : Date.parse(grant.expiresAt)
        entry.expiresAtMs = parsed !== null && Number.isFinite(parsed) ? parsed : null
        return grant.url
      })
      .catch((error) => {
        if (urlCache.current.get(id) === entry) urlCache.current.delete(id)
        throw error
      })
    urlCache.current.set(id, entry)
    return entry.promise
  }, [])
  const close = () => setOpen(null)
  const reloadAll = () => {
    table.reload()
    entities.reload()
  }
  const { busy, run } = useContentRun(reloadAll, (error) => t(mediaFailureMessage(codeOf(error))))
  const noteCleanup = (result: { cleanupPending: boolean } | void) => {
    if (result !== undefined && result.cleanupPending) toast.add({ title: t('admin.media.cleanupPending'), type: 'info' })
  }

  const loadUsages = useCallback((id: string) => {
    const client = getSupabaseClient()
    if (client === null) {
      setUsages({ status: 'error' })
      return
    }
    setUsages({ status: 'loading' })
    getMediaAssetUsages(client, id).then(
      (rows) => setUsages({ status: 'ready', rows }),
      (error: unknown) => {
        log.warn('reading media usages failed', error)
        setUsages({ status: 'error' })
      },
    )
  }, [])

  const openView = (asset: MediaAsset) => {
    setOpen({ kind: 'view', asset })
    loadUsages(asset.id)
  }

  const openAsset = (asset: MediaAsset) => {
    const client = getSupabaseClient()
    if (client === null) return
    const tab = window.open('about:blank', '_blank')
    readMediaUrl(client, asset.id).then(
      (url) => {
        if (tab === null) return
        tab.opener = null
        tab.location.href = url
      },
      (error: unknown) => {
        tab?.close()
        log.warn('a media link could not be made', error)
        toast.add({ title: t(mediaFailureMessage(codeOf(error))), type: 'error', priority: 'high' })
      },
    )
  }

  const handleSelectedChange = (next: ReadonlySet<string>) => {
    setSelectedIds(new Set(next))
  }

  const handleUpload = (items: readonly { file: File; name: string }[], context: MediaUploadContext | null) => {
    if (items.length === 1) {
      const single = items[0] as { file: File; name: string }
      const options = context === null ? undefined : { context }
      void run((client) => (options === undefined ? uploadMedia(client, single.file, single.name) : uploadMedia(client, single.file, single.name, options)), t('admin.media.uploaded'), close)
      return
    }
    void run(
      async (client) => {
        setUploadProgress({ done: 0, total: items.length })
        try {
          const results = await runBoundedQueue(items, MAX_UPLOAD_CONCURRENCY, async (item) => {
            await uploadMedia(client, item.file, item.name, context === null ? {} : { context })
            setUploadProgress((prev) => ({ done: (prev?.done ?? 0) + 1, total: items.length }))
          })
          const failed = results.filter((result) => result.status === 'rejected')
          const succeeded = results.length - failed.length
          if (failed.length > 0 && succeeded === 0) throw failed[0]?.reason
          if (failed.length > 0) {
            toast.add({ title: t('admin.media.upload.partial', { done: succeeded, failed: failed.length }), type: 'info' })
          }
        } finally {
          setUploadProgress(null)
        }
      },
      t('admin.media.upload.batchDone', { count: items.length }),
      close,
    )
  }

  const handleBatchPublish = () => {
    const ids = [...selectedIds]
    void run(
      async (client) => {
        const result = await publishMediaBatch(client, ids)
        invalidateUrls(ids)
        const failedIds = result.results.filter((item) => item.status === 'failed').map((item) => item.id)
        setSelectedIds(new Set(failedIds))
        if (result.summary.failed > 0) {
          toast.add({
            title: t('admin.media.batchPublishPartial', { published: result.summary.published + result.summary.alreadyPublished, failed: result.summary.failed }),
            type: 'error',
            priority: 'high',
          })
        }
      },
      t('admin.media.batchPublished', { count: ids.length }),
      close,
    )
  }

  const entityRows = entities.state.status === 'ready' ? entities.state.rows : []
  const dialog =
    open === null ? null : open.kind === 'upload' ? (
      rules.state.status === 'ready' ? (
        <MediaUploadDialog
          rules={rules.state.rows}
          entities={entityRows}
          defaultContext={defaultContextFromFilters(table.query.filters)}
          pending={busy}
          progress={uploadProgress}
          onClose={close}
          onSubmit={handleUpload}
        />
      ) : null
    ) : open.kind === 'batch-publish' ? (
      <BatchPublishMediaDialog count={selectedIds.size} pending={busy} onClose={close} onConfirm={handleBatchPublish} />
    ) : open.kind === 'view' ? (
      <MediaRowView asset={open.asset} usages={usages} onRetryUsages={() => loadUsages(open.asset.id)} onOpen={() => openAsset(open.asset)} onClose={close} />
    ) : open.kind === 'reclassify' ? (
      <ReclassifyMediaDialog
        name={open.asset.originalName}
        initial={assetContext(open.asset)}
        entities={entityRows}
        pending={busy}
        onClose={close}
        onSubmit={(context) => void run((client) => updateMediaAssetContext(client, open.asset.id, context), t('admin.media.reclassify.saved'), close)}
      />
    ) : open.kind === 'publish' ? (
      <PublishMediaDialog
        name={open.asset.originalName}
        published={open.asset.published}
        pending={busy}
        onClose={close}
        onConfirm={() =>
          void run(
            (client) =>
              (open.asset.published ? unpublishMedia(client, open.asset.id).then(noteCleanup) : publishMedia(client, open.asset.id)).then(() => {
                invalidateUrls([open.asset.id])
              }),
            t(open.asset.published ? 'admin.media.unpublished' : 'admin.media.published'),
            close,
          )
        }
      />
    ) : (
      <DeleteMediaDialog
        name={open.asset.originalName}
        pending={busy}
        onClose={close}
        onConfirm={() =>
          void run(
            (client) =>
              deleteMedia(client, open.asset.id)
                .then(noteCleanup)
                .then(() => {
                  invalidateUrls([open.asset.id])
                }),
            t('admin.media.deleted'),
            close,
          )
        }
      />
    )

  return (
    <MediaView
      {...table}
      onRetry={table.reload}
      canUpload={rules.state.status === 'ready'}
      rulesProblem={rules.state.status !== 'error' ? 'none' : online ? 'error' : 'offline'}
      onRetryRules={rules.reload}
      entities={entityRows}
      entitiesProblem={entities.state.status !== 'error' ? 'none' : online ? 'error' : 'offline'}
      onRetryEntities={entities.reload}
      selectedIds={selectedIds}
      onSelectedChange={handleSelectedChange}
      onClearSelection={() => setSelectedIds(new Set())}
      onBatchPublish={() => setOpen({ kind: 'batch-publish' })}
      onUpload={() => setOpen({ kind: 'upload' })}
      onView={openView}
      onReclassify={(asset) => setOpen({ kind: 'reclassify', asset })}
      onPublish={(asset) => setOpen({ kind: 'publish', asset })}
      onDelete={(asset) => setOpen({ kind: 'delete', asset })}
      resolveUrl={resolveUrl}
      dialog={dialog}
    />
  )
}
