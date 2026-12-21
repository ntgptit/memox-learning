import { useCallback, useEffect, useState } from 'react'

import { MAX_UPLOAD_CONCURRENCY, publishMedia, runBoundedQueue, uploadMedia } from '@/features/media'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import {
  attachAudioTrackMedia,
  loadAdminAudioTracks,
  upsertAudioTrackSlot,
} from '../data/ebook-admin-api'
import { matchAudioFilesToSlots } from '../domain/chapter-audio-slots'
import type { AdminAudioManagerData } from '../domain/ebook-admin-models'

async function probeAudioDurationMs(file: File): Promise<number | null> {
  if (
    typeof window === 'undefined' ||
    typeof URL.createObjectURL !== 'function' ||
    typeof Audio === 'undefined' ||
    (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent))
  ) {
    return null
  }
  const objectUrl = URL.createObjectURL(file)
  try {
    return await new Promise<number | null>((resolve) => {
      const audio = new Audio()
      const timer = window.setTimeout(() => resolve(null), 500)
      const finish = (value: number | null) => {
        window.clearTimeout(timer)
        resolve(value)
      }
      audio.onloadedmetadata = () => {
        const ms = Number.isFinite(audio.duration) && audio.duration > 0 ? Math.round(audio.duration * 1000) : null
        finish(ms)
      }
      audio.onerror = () => finish(null)
      audio.src = objectUrl
    })
  } catch {
    return null
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export interface UseAdminEbookAudioResult {
  status: 'loading' | 'ready' | 'notFound' | 'error'
  data: AdminAudioManagerData | null
  busy: boolean
  busyTrackKey: string | null
  reload: () => void
  addTrackSlot: (input: { trackKey: string; label: string; chapterId: string | null }) => Promise<boolean>
  attachFile: (trackKey: string, file: File) => Promise<boolean>
  batchAttachFiles: (files: File[]) => Promise<void>
  detachTrack: (trackKey: string) => Promise<boolean>
}

export function useAdminEbookAudio(ebookId: string): UseAdminEbookAudioResult {
  const t = useT()
  const toast = useToast()
  const [status, setStatus] = useState<'loading' | 'ready' | 'notFound' | 'error'>(() =>
    getSupabaseClient() === null ? 'error' : 'loading',
  )
  const [data, setData] = useState<AdminAudioManagerData | null>(null)
  const [busy, setBusy] = useState(false)
  const [busyTrackKey, setBusyTrackKey] = useState<string | null>(null)
  const [tick, setTick] = useState(0)

  const reload = useCallback(() => setTick((prev) => prev + 1), [])

  useEffect(() => {
    const client = getSupabaseClient()
    if (client === null) return
    let cancelled = false
    void loadAdminAudioTracks(client, ebookId)
      .then((result) => {
        if (cancelled) return
        setData(result)
        setStatus(result.book === null ? 'notFound' : 'ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [ebookId, tick])

  const addTrackSlot = useCallback(
    async (input: { trackKey: string; label: string; chapterId: string | null }): Promise<boolean> => {
      const client = getSupabaseClient()
      if (client === null) return false
      setBusy(true)
      try {
        await upsertAudioTrackSlot(client, {
          ebookId,
          chapterId: input.chapterId,
          trackKey: input.trackKey.trim(),
          label: input.label.trim(),
        })
        toast.add({ title: t('ebooks.admin.audio.slotSaved'), type: 'success' })
        reload()
        return true
      } catch {
        toast.add({ title: t('ebooks.admin.saveError'), type: 'error', priority: 'high' })
        return false
      } finally {
        setBusy(false)
      }
    },
    [ebookId, reload, t, toast],
  )

  const attachFile = useCallback(
    async (trackKey: string, file: File): Promise<boolean> => {
      const client = getSupabaseClient()
      if (client === null) return false
      setBusy(true)
      setBusyTrackKey(trackKey)
      try {
        const [assetId, durationMs] = await Promise.all([
          uploadMedia(client, file, file.name, {
            context: { module: 'ebooks', entityType: 'ebook', entityId: ebookId },
          }),
          probeAudioDurationMs(file),
        ])
        await publishMedia(client, assetId)
        await attachAudioTrackMedia(client, {
          ebookId,
          trackKey,
          mediaAssetId: assetId,
          durationMs,
        })
        toast.add({ title: t('ebooks.admin.audio.attachedSuccess', { trackKey }), type: 'success' })
        reload()
        return true
      } catch {
        toast.add({ title: t('ebooks.admin.saveError'), type: 'error', priority: 'high' })
        return false
      } finally {
        setBusy(false)
        setBusyTrackKey(null)
      }
    },
    [ebookId, reload, t, toast],
  )

  const batchAttachFiles = useCallback(
    async (files: File[]) => {
      const client = getSupabaseClient()
      if (client === null || data === null || files.length === 0) return
      const { matched, unmatched } = matchAudioFilesToSlots(files, data.tracks)
      if (matched.length === 0) {
        toast.add({ title: t('ebooks.admin.audio.batchNoMatch'), type: 'info' })
        return
      }
      setBusy(true)
      try {
        const results = await runBoundedQueue(matched, MAX_UPLOAD_CONCURRENCY, async ({ trackKey, file }) => {
          const [assetId, durationMs] = await Promise.all([
            uploadMedia(client, file, file.name, {
              context: { module: 'ebooks', entityType: 'ebook', entityId: ebookId },
            }),
            probeAudioDurationMs(file),
          ])
          await publishMedia(client, assetId)
          await attachAudioTrackMedia(client, {
            ebookId,
            trackKey,
            mediaAssetId: assetId,
            durationMs,
          })
          return trackKey
        })
        const succeeded = results.filter((item) => item.status === 'fulfilled').length
        const failed = results.length - succeeded
        if (failed > 0) {
          toast.add({
            title: t('ebooks.admin.audio.batchPartial', {
              matched: succeeded,
              failed,
              unmatched: unmatched.length,
            }),
            type: 'error',
            priority: 'high',
          })
        } else {
          toast.add({
            title: t('ebooks.admin.audio.batchResult', { matched: succeeded, unmatched: unmatched.length }),
            type: 'success',
          })
        }
        reload()
      } finally {
        setBusy(false)
      }
    },
    [data, ebookId, reload, t, toast],
  )

  const detachTrack = useCallback(
    async (trackKey: string): Promise<boolean> => {
      const client = getSupabaseClient()
      if (client === null) return false
      setBusy(true)
      setBusyTrackKey(trackKey)
      try {
        await attachAudioTrackMedia(client, {
          ebookId,
          trackKey,
          mediaAssetId: null,
          durationMs: null,
        })
        toast.add({ title: t('ebooks.admin.audio.detachedSuccess', { trackKey }), type: 'success' })
        reload()
        return true
      } catch {
        toast.add({ title: t('ebooks.admin.saveError'), type: 'error', priority: 'high' })
        return false
      } finally {
        setBusy(false)
        setBusyTrackKey(null)
      }
    },
    [ebookId, reload, t, toast],
  )

  return { status, data, busy, busyTrackKey, reload, addTrackSlot, attachFile, batchAttachFiles, detachTrack }
}
