import { useEffect, useRef, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useT } from '@/shared/hooks/use-t'
import { createLogger } from '@/shared/logging/logger'

import { MediaRequestError, UPLOAD_ABORTED, uploadMedia } from '../data/media-admin'
import { MAX_UPLOAD_CONCURRENCY, runBoundedQueue, type MediaUploadContext } from '../domain/media-context'
import { mediaFailureMessage } from '../domain/media-failure'
import { byFileName, type MediaRef } from '../domain/media-rules'

const log = createLogger('admin-media-upload')

type Space = 'system' | 'personal'
const spaceOptions = (space: Space, context?: MediaUploadContext) =>
  space === 'personal' ? { space } : context === undefined ? {} : { context }

export function useSingleMediaUpload(space: Space, kind: MediaRef['kind'], onUploaded: (ref: MediaRef) => void, context?: MediaUploadContext) {
  const t = useT()
  const [uploading, setUploading] = useState(false)
  const [sent, setSent] = useState(0)
  const [failure, setFailure] = useState<string | null>(null)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])

  const upload = (file: File) => {
    const client = getSupabaseClient()
    if (client === null) return
    const abort = new AbortController()
    controller.current = abort
    setUploading(true)
    setSent(0)
    setFailure(null)
    uploadMedia(client, file, file.name, { ...spaceOptions(space, context), signal: abort.signal, onProgress: (fraction) => setSent(fraction * 100) })
      .then(
        (id) => onUploaded({ id, name: file.name, kind, status: 'draft' }),
        (error: unknown) => {
          if (error instanceof MediaRequestError && error.code === UPLOAD_ABORTED) return
          log.warn('uploading a file of an exam failed', error)
          setFailure(t(mediaFailureMessage(error instanceof MediaRequestError ? error.code : null)))
        },
      )
      .finally(() => {
        if (controller.current === abort) controller.current = null
        setUploading(false)
      })
  }
  const cancel = () => controller.current?.abort()
  return { uploading, sent, failure, upload, cancel }
}

export function useBatchMediaUpload(space: Space, kind: MediaRef['kind'], onDone: (uploaded: { ref: MediaRef; file: File }[]) => void, context?: MediaUploadContext) {
  const t = useT()
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  const upload = async (picked: File[]) => {
    const client = getSupabaseClient()
    if (client === null || picked.length === 0) return
    const ordered = [...picked].sort(byFileName)
    const uploaded: { ref: MediaRef; file: File }[] = []
    let firstError: unknown = null
    setFailure(null)
    setProgress({ done: 0, total: ordered.length })
    try {
      const results = await runBoundedQueue(ordered, MAX_UPLOAD_CONCURRENCY, async (file) => {
        const id = await uploadMedia(client, file, file.name, spaceOptions(space, context))
        setProgress((prev) => ({ done: (prev?.done ?? 0) + 1, total: ordered.length }))
        return { ref: { id, name: file.name, kind, status: 'draft' as const }, file }
      })
      for (const result of results) {
        if (result.status === 'fulfilled') uploaded.push(result.value)
        else if (firstError === null) firstError = result.reason
      }
      if (firstError !== null) {
        log.warn('uploading files of an exam failed', firstError)
        setFailure(t(mediaFailureMessage(firstError instanceof MediaRequestError ? firstError.code : null)))
      }
    } finally {
      setProgress(null)
    }
    if (uploaded.length > 0) onDone(uploaded)
  }
  return { progress, failure, upload }
}
