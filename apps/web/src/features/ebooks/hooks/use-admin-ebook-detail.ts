import { useCallback, useEffect, useState } from 'react'

import { publishMedia } from '@/features/media'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import {
  loadAdminEbookDetail,
  publishEbook,
  setEbookTranslationLanguage,
  upsertEbook,
  upsertEbookChapter,
  type UpsertBookInput,
  type UpsertChapterInput,
} from '../data/ebook-admin-api'
import { bookPublishRefusal } from '../domain/book-publish-readiness'
import type { AdminEbookDetailData, AdminEbookStatus } from '../domain/ebook-admin-models'
import { translationSourceRefusal } from '../domain/translation-source-validation'

export interface UseAdminEbookDetailResult {
  status: 'loading' | 'ready' | 'notFound' | 'error'
  data: AdminEbookDetailData | null
  busy: boolean
  reload: () => void
  saveBook: (input: UpsertBookInput) => Promise<boolean>
  publishBook: () => Promise<boolean>
  setTranslationLanguage: (languageId: number, status: AdminEbookStatus, position: number) => Promise<boolean>
  saveChapter: (input: UpsertChapterInput) => Promise<boolean>
}

export function useAdminEbookDetail(ebookId: string): UseAdminEbookDetailResult {
  const t = useT()
  const toast = useToast()
  const [status, setStatus] = useState<'loading' | 'ready' | 'notFound' | 'error'>(() =>
    getSupabaseClient() === null ? 'error' : 'loading',
  )
  const [data, setData] = useState<AdminEbookDetailData | null>(null)
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)

  const reload = useCallback(() => setTick((prev) => prev + 1), [])

  useEffect(() => {
    const client = getSupabaseClient()
    if (client === null) return
    let cancelled = false
    void loadAdminEbookDetail(client, ebookId)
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

  const saveBook = useCallback(
    async (input: UpsertBookInput): Promise<boolean> => {
      const client = getSupabaseClient()
      if (client === null) return false
      setBusy(true)
      try {
        await upsertEbook(client, input)
        toast.add({ title: t('ebooks.admin.saveSuccess'), type: 'success' })
        reload()
        return true
      } catch {
        toast.add({ title: t('ebooks.admin.saveError'), type: 'error', priority: 'high' })
        return false
      } finally {
        setBusy(false)
      }
    },
    [reload, t, toast],
  )

  const coverMediaId = data?.book?.coverMediaId ?? null
  const publishBook = useCallback(async (): Promise<boolean> => {
    const client = getSupabaseClient()
    if (client === null) return false
    setBusy(true)
    try {
      try {
        await publishEbook(client, ebookId)
      } catch (error) {
        if (coverMediaId === null || bookPublishRefusal(error) !== 'ebook_cover_not_published') throw error
        await publishMedia(client, coverMediaId)
        await publishEbook(client, ebookId)
      }
      toast.add({ title: t('ebooks.admin.publish.done'), type: 'success' })
      reload()
      return true
    } catch (error) {
      const refusal = bookPublishRefusal(error)
      toast.add({ title: t(refusal === null ? 'ebooks.admin.saveError' : `ebooks.admin.publish.refused.${refusal}`), type: 'error', priority: 'high' })
      if (refusal !== null) reload()
      return false
    } finally {
      setBusy(false)
    }
  }, [coverMediaId, ebookId, reload, t, toast])

  const setTranslationLanguage = useCallback(
    async (languageId: number, nextStatus: AdminEbookStatus, position: number): Promise<boolean> => {
      const client = getSupabaseClient()
      if (client === null) return false
      setBusy(true)
      try {
        await setEbookTranslationLanguage(client, { ebookId, languageId, status: nextStatus, position })
        toast.add({ title: t('ebooks.admin.detail.languageUpdated'), type: 'success' })
        reload()
        return true
      } catch (error) {
        const title = translationSourceRefusal(error) === 'translation_source_language'
          ? t('ebooks.admin.detail.languageIsTranslationSource')
          : t('ebooks.admin.saveError')
        toast.add({ title, type: 'error', priority: 'high' })
        return false
      } finally {
        setBusy(false)
      }
    },
    [ebookId, reload, t, toast],
  )

  const saveChapter = useCallback(
    async (input: UpsertChapterInput): Promise<boolean> => {
      const client = getSupabaseClient()
      if (client === null) return false
      setBusy(true)
      try {
        await upsertEbookChapter(client, input)
        toast.add({ title: t('ebooks.admin.saveSuccess'), type: 'success' })
        reload()
        return true
      } catch (error) {
        const title =
          translationSourceRefusal(error) === null ? t('ebooks.admin.saveError') : t('ebooks.admin.detail.chapterTranslationSourceRefused')
        toast.add({ title, type: 'error', priority: 'high' })
        return false
      } finally {
        setBusy(false)
      }
    },
    [reload, t, toast],
  )

  return { status, data, busy, reload, saveBook, publishBook, setTranslationLanguage, saveChapter }
}
