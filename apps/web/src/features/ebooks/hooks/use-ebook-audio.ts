import type { EbookAudioPlaybackState } from '@memox/ebook-templates/renderer'
import type { EbookAudioCue } from '@memox/ebook-templates/schema'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { readPublishedMediaUrls } from '@/features/media'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useAudioBackground } from '@/shared/hooks/use-audio-background'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import type { AudioBackgroundPolicy } from '@/shared/lib/audio-background'

import {
  assignAudioSource,
  attachPlaybackListeners,
  seekAudioStart,
  waitForAudioMetadata,
  type AudioElementLike,
} from '../domain/ebook-audio-element'
import type { EbookAudioTrack } from '../domain/ebook-models'

export type { AudioElementLike }

export interface UseEbookAudioOptions {
  tracks: readonly EbookAudioTrack[]
  mediaAssetIds: readonly string[]
  createAudio?: () => AudioElementLike
  fetchUrls?: (ids: readonly string[]) => Promise<Record<string, string>>
  backgroundPolicy?: AudioBackgroundPolicy
}

export interface EbookAudioController {
  audioState: EbookAudioPlaybackState
  availableTrackKeys: ReadonlySet<string>
  availableMediaAssetIds: ReadonlySet<string>
  resolveMediaUrl: (assetId: string) => string | null
  resolveAudioTrackUrl: (trackKey: string) => string | null
  playCue: (cue: EbookAudioCue) => Promise<void>
  notifyPending: (cue: EbookAudioCue) => void
  stop: () => void
}

function defaultFetchUrls(ids: readonly string[]): Promise<Record<string, string>> {
  const client = getSupabaseClient()
  if (client === null) return Promise.resolve({})
  return readPublishedMediaUrls(client, ids)
}

export function useEbookAudio({
  tracks,
  mediaAssetIds,
  createAudio,
  fetchUrls = defaultFetchUrls,
  backgroundPolicy,
}: UseEbookAudioOptions): EbookAudioController {
  const t = useT()
  const toast = useToast()
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({})
  const [settledAssetKey, setSettledAssetKey] = useState<string | null>(null)
  const [audioState, setAudioState] = useState<EbookAudioPlaybackState>({ activeCueId: null, status: 'idle' })
  const audioRef = useRef<AudioElementLike | null>(null)
  const cleanupListenersRef = useRef<(() => void) | null>(null)
  const activeAbortRef = useRef<AbortController | null>(null)
  const requestIdRef = useRef(0)
  const mountedRef = useRef(true)
  const signedUrlsRef = useRef(signedUrls)
  const fetchUrlsRef = useRef(fetchUrls)

  useEffect(() => {
    signedUrlsRef.current = signedUrls
    fetchUrlsRef.current = fetchUrls
  }, [fetchUrls, signedUrls])

  const trackByKey = useMemo(() => {
    const map = new Map<string, EbookAudioTrack>()
    for (const track of tracks) map.set(track.trackKey, track)
    return map
  }, [tracks])

  const availableTrackKeys = useMemo(() => {
    const keys = new Set<string>()
    for (const track of tracks) {
      if (track.mediaAssetId !== null && track.mediaAssetId.length > 0) keys.add(track.trackKey)
    }
    return keys
  }, [tracks])

  const allAssetIds = useMemo(() => {
    const ids = new Set<string>()
    for (const id of mediaAssetIds) {
      if (id.length > 0) ids.add(id)
    }
    for (const track of tracks) {
      if (track.mediaAssetId !== null && track.mediaAssetId.length > 0) ids.add(track.mediaAssetId)
    }
    return [...ids].sort()
  }, [mediaAssetIds, tracks])

  const assetKey = allAssetIds.join(',')

  useEffect(() => {
    if (assetKey === '') return
    const controller = new AbortController()
    const ids = assetKey.split(',')
    void fetchUrlsRef
      .current(ids)
      .then((urls) => {
        if (controller.signal.aborted) return
        setSignedUrls((prev) => ({ ...prev, ...urls }))
      })
      .catch(() => undefined)
      .finally(() => {
        if (!controller.signal.aborted) setSettledAssetKey(assetKey)
      })
    return () => {
      controller.abort()
    }
  }, [assetKey])

  const teardownPlayback = useCallback(() => {
    activeAbortRef.current?.abort()
    activeAbortRef.current = null
    cleanupListenersRef.current?.()
    cleanupListenersRef.current = null
    if (audioRef.current !== null) {
      audioRef.current.pause()
    }
  }, [])

  const stop = useCallback(() => {
    requestIdRef.current += 1
    teardownPlayback()
    if (mountedRef.current) {
      setAudioState({ activeCueId: null, status: 'idle' })
    }
  }, [teardownPlayback])

  const { mayStart } = useAudioBackground({ hold: stop, policy: backgroundPolicy })

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      requestIdRef.current += 1
      activeAbortRef.current?.abort()
      activeAbortRef.current = null
      cleanupListenersRef.current?.()
      cleanupListenersRef.current = null
      audioRef.current?.pause()
    }
  }, [])

  const notifyPending = useCallback(() => {
    toast.add({ title: t('ebooks.audio.comingSoon'), type: 'info' })
  }, [t, toast])

  const failPlayback = useCallback(
    (cueId: string, reason: 'unreachable' | 'playback') => {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false
      setAudioState({ activeCueId: cueId, status: offline || reason === 'unreachable' ? 'offline' : 'error' })
      toast.add({
        id: 'ebook-audio-failure',
        title: t(offline ? 'ebooks.audio.offline' : 'ebooks.audio.playFailed'),
        type: offline ? 'info' : 'error',
      })
    },
    [t, toast],
  )

  const resolveAssetIdForCue = useCallback(
    (cue: EbookAudioCue): string | null => {
      if (cue.trackKey !== undefined) {
        const track = trackByKey.get(cue.trackKey)
        if (track === undefined) return null
        return track.mediaAssetId !== null && track.mediaAssetId.length > 0 ? track.mediaAssetId : null
      }
      if (cue.assetId !== undefined && cue.assetId !== null && cue.assetId.length > 0) return cue.assetId
      return null
    },
    [trackByKey],
  )

  const resolveMediaUrl = useCallback(
    (assetId: string): string | null => signedUrls[assetId] ?? null,
    [signedUrls],
  )

  const resolveAudioTrackUrl = useCallback(
    (trackKey: string): string | null => {
      const track = trackByKey.get(trackKey)
      if (track === undefined || track.mediaAssetId === null || track.mediaAssetId.length === 0) return null
      return signedUrls[track.mediaAssetId] ?? `ebook-asset://${track.mediaAssetId}`
    },
    [signedUrls, trackByKey],
  )

  const availableMediaAssetIds = useMemo(() => {
    const isLoading = settledAssetKey !== assetKey
    const set = new Set<string>([...Object.keys(signedUrls), ...(isLoading ? allAssetIds : [])])
    for (const track of tracks) {
      if (track.mediaAssetId !== null && track.mediaAssetId.length > 0) set.add(track.mediaAssetId)
    }
    return set
  }, [allAssetIds, assetKey, settledAssetKey, signedUrls, tracks])

  const playCue = useCallback(
    async (cue: EbookAudioCue) => {
      if (audioState.activeCueId === cue.cueId && audioState.status === 'playing') {
        stop()
        return
      }
      const assetId = resolveAssetIdForCue(cue)
      if (assetId === null) {
        notifyPending()
        return
      }

      const requestId = (requestIdRef.current += 1)
      teardownPlayback()
      const controller = new AbortController()
      activeAbortRef.current = controller
      const isCurrent = () => mountedRef.current && requestIdRef.current === requestId && !controller.signal.aborted

      setAudioState({ activeCueId: cue.cueId, status: 'loading' })

      let url = signedUrlsRef.current[assetId]
      if (url === undefined) {
        try {
          const fetched = await fetchUrlsRef.current([assetId])
          if (!isCurrent()) return
          url = fetched[assetId]
          if (url !== undefined) {
            setSignedUrls((prev) => ({ ...prev, ...fetched }))
          }
        } catch {
          if (isCurrent()) failPlayback(cue.cueId, 'unreachable')
          return
        }
      }

      if (!isCurrent()) return
      if (url === undefined) {
        failPlayback(cue.cueId, 'unreachable')
        return
      }

      const element = audioRef.current ?? (createAudio ? createAudio() : new Audio())
      audioRef.current = element

      const startSeconds = Math.max(0, (cue.startMs ?? 0) / 1000)
      const endSeconds = cue.endMs !== undefined && cue.endMs > 0 ? cue.endMs / 1000 : null
      const sourceChanged = assignAudioSource(element, url)

      if (sourceChanged && startSeconds > 0 && (element.readyState ?? 1) < 1) {
        const metaResult = await waitForAudioMetadata(element, controller.signal)
        if (!isCurrent()) return
        if (metaResult === 'error') {
          failPlayback(cue.cueId, 'playback')
          return
        }
      }

      if (!isCurrent()) return

      const handleEnd = () => {
        if (isCurrent()) stop()
      }
      const handleTimeUpdate = () => {
        if (isCurrent() && endSeconds !== null && element.currentTime >= endSeconds) {
          stop()
        }
      }
      const handleError = () => {
        if (!isCurrent()) return
        cleanupListenersRef.current?.()
        cleanupListenersRef.current = null
        failPlayback(cue.cueId, 'playback')
      }

      cleanupListenersRef.current = attachPlaybackListeners(element, { ended: handleEnd, timeupdate: handleTimeUpdate, error: handleError })

      seekAudioStart(element, startSeconds)
      if (!mayStart()) {
        stop()
        return
      }

      try {
        await element.play()
        if (!isCurrent()) {
          element.pause()
          return
        }
        setAudioState({ activeCueId: cue.cueId, status: 'playing' })
      } catch {
        if (!isCurrent()) return
        cleanupListenersRef.current?.()
        cleanupListenersRef.current = null
        failPlayback(cue.cueId, 'playback')
      }
    },
    [
      audioState.activeCueId,
      audioState.status,
      createAudio,
      failPlayback,
      mayStart,
      notifyPending,
      resolveAssetIdForCue,
      stop,
      teardownPlayback,
    ],
  )

  return {
    audioState,
    availableTrackKeys,
    availableMediaAssetIds,
    resolveMediaUrl,
    resolveAudioTrackUrl,
    playCue,
    notifyPending,
    stop,
  }
}
