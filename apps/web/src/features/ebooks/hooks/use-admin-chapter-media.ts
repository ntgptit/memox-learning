import { useCallback, useEffect, useMemo, useState } from 'react'

import { MAX_UPLOAD_CONCURRENCY, readMediaUrl, runBoundedQueue, uploadMedia } from '@/features/media'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import { loadMediaAssetStatuses } from '../data/ebook-admin-api'
import type { AdminMediaAssetStatus } from '../domain/ebook-admin-models'

const EMPTY_MEDIA_STATUSES: Record<string, AdminMediaAssetStatus> = {}

export function useAdminChapterMedia(chapterId: string, referencedMediaIds: readonly string[]) {
  const t = useT()
  const toast = useToast()
  const [uploadedMediaIds, setUploadedMediaIds] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  const [statusEntry, setStatusEntry] = useState<{
    key: string
    statuses: Record<string, AdminMediaAssetStatus>
  }>({ key: '', statuses: EMPTY_MEDIA_STATUSES })
  const [signedMediaUrls, setSignedMediaUrls] = useState<Record<string, string>>({})

  const mediaKey = useMemo(
    () => [...new Set([...referencedMediaIds, ...uploadedMediaIds])].sort().join(','),
    [referencedMediaIds, uploadedMediaIds],
  )

  useEffect(() => {
    const client = getSupabaseClient()
    const ids = mediaKey === '' ? [] : mediaKey.split(',')
    if (client === null || ids.length === 0) return
    let cancelled = false
    void loadMediaAssetStatuses(client, ids)
      .then((statuses) => {
        if (!cancelled) setStatusEntry({ key: mediaKey, statuses })
      })
      .catch(() => undefined)
    void runBoundedQueue(ids, MAX_UPLOAD_CONCURRENCY, async (id) => ({
      id,
      url: await readMediaUrl(client, id),
    })).then((settled) => {
      if (cancelled) return
      const urls: Record<string, string> = {}
      for (const item of settled) {
        if (item.status === 'fulfilled') urls[item.value.id] = item.value.url
      }
      setSignedMediaUrls(urls)
    })
    return () => {
      cancelled = true
    }
  }, [mediaKey])

  const mediaStatuses = mediaKey !== '' && statusEntry.key === mediaKey ? statusEntry.statuses : EMPTY_MEDIA_STATUSES

  const uploadChapterImages = useCallback(
    async (files: File[]) => {
      const client = getSupabaseClient()
      if (client === null || files.length === 0) return
      setUploading(true)
      try {
        const results = await runBoundedQueue(files, MAX_UPLOAD_CONCURRENCY, (file) =>
          uploadMedia(client, file, file.name, {
            context: { module: 'ebooks', entityType: 'ebook_chapter', entityId: chapterId },
          }),
        )
        const nextIds: string[] = []
        for (const result of results) {
          if (result.status === 'fulfilled') nextIds.push(result.value)
        }
        const failed = results.length - nextIds.length
        if (nextIds.length > 0) {
          setUploadedMediaIds((prev) => [...new Set([...prev, ...nextIds])])
        }
        if (failed > 0 && nextIds.length > 0) {
          toast.add({
            title: t('ebooks.admin.chapter.mediaPartial', { done: nextIds.length, failed }),
            type: 'error',
            priority: 'high',
          })
        } else if (nextIds.length > 0) {
          toast.add({ title: t('ebooks.admin.chapter.mediaUploaded', { count: nextIds.length }), type: 'success' })
        } else {
          toast.add({ title: t('ebooks.admin.saveError'), type: 'error', priority: 'high' })
        }
      } finally {
        setUploading(false)
      }
    },
    [chapterId, t, toast],
  )

  return { mediaStatuses, uploadedMediaIds, signedMediaUrls, uploading, uploadChapterImages }
}
