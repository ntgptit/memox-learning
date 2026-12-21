import { loadVolumeDefinition } from '@memox/ebook-templates/registry'
import type { EbookVolumeDefinition } from '@memox/ebook-templates/renderer'
import {
  formatMinTemplateVersion,
  migrateEbookDocument,
  type EbookChapterDocument,
} from '@memox/ebook-templates/schema'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { MAX_UPLOAD_CONCURRENCY, publishMedia, runBoundedQueue } from '@/features/media'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import {
  isConflictError,
  loadAdminChapterStudio,
  loadMediaAssetStatuses,
  publishChapterRevision,
  saveChapterDraft,
} from '../data/ebook-admin-api'
import { initialTranslationTexts, skeletonDocument } from '../domain/admin-chapter-initial-texts'
import { computeCandidateHash } from '../domain/candidate-hash'
import { validateChapterDraft, type ChapterValidationResult } from '../domain/chapter-validation'
import type { AdminChapterStudioData, AdminMediaAssetStatus } from '../domain/ebook-admin-models'
import { historicalDeletedIds } from '../domain/revision-id-history'
import {
  normaliseLanguageKeys,
  studioLanguageContext,
  translationSourceRefusal,
  translationsByLanguageCode,
} from '../domain/translation-source-validation'

import { useAdminChapterMedia } from './use-admin-chapter-media'

export interface UseAdminEbookChapterResult {
  status: 'loading' | 'ready' | 'notFound' | 'error'
  studio: AdminChapterStudioData | null
  documentText: string
  translationTexts: Record<string, string>
  selectedTranslationLang: string
  validation: ChapterValidationResult
  sourceTranslations: Readonly<Record<string, Readonly<Record<string, string>>>>
  candidateHash: string
  hasUnsavedChanges: boolean
  mediaStatuses: Record<string, AdminMediaAssetStatus>
  uploadedMediaIds: string[]
  signedMediaUrls: Record<string, string>
  loadedVolume: EbookVolumeDefinition | null
  previewMode: 'crafted' | 'reading'
  showTranslation: boolean
  saving: boolean
  publishing: boolean
  uploading: boolean
  conflictError: boolean
  setDocumentText: (value: string) => void
  setTranslationText: (langKey: string, value: string) => void
  setSelectedTranslationLang: (langKey: string) => void
  setPreviewMode: (mode: 'crafted' | 'reading') => void
  toggleTranslation: () => void
  uploadChapterImages: (files: File[]) => Promise<void>
  saveDraft: () => Promise<boolean>
  publish: () => Promise<boolean>
  reload: () => void
}

export function useAdminEbookChapter(ebookId: string, chapterId: string): UseAdminEbookChapterResult {
  const t = useT()
  const toast = useToast()
  const [status, setStatus] = useState<'loading' | 'ready' | 'notFound' | 'error'>(() =>
    getSupabaseClient() === null ? 'error' : 'loading',
  )
  const [studio, setStudio] = useState<AdminChapterStudioData | null>(null)
  const [documentText, setDocumentText] = useState('')
  const [translationTexts, setTranslationTexts] = useState<Record<string, string>>({})
  const [selectedTranslationLang, setSelectedTranslationLang] = useState('vi')
  const [hashEntry, setHashEntry] = useState<{ doc: EbookChapterDocument; hash: string } | null>(null)
  const [savedHash, setSavedHash] = useState<string | null>(null)
  const [loadedVolume, setLoadedVolume] = useState<EbookVolumeDefinition | null>(null)
  const [previewMode, setPreviewMode] = useState<'crafted' | 'reading'>('crafted')
  const [showTranslation, setShowTranslation] = useState(true)
  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [conflictError, setConflictError] = useState(false)
  const [tick, setTick] = useState(0)

  const reload = useCallback(() => {
    setConflictError(false)
    setTick((prev) => prev + 1)
  }, [])

  useEffect(() => {
    const client = getSupabaseClient()
    if (client === null) return
    let cancelled = false
    void loadAdminChapterStudio(client, ebookId, chapterId)
      .then((result) => {
        if (cancelled) return
        setStudio(result)
        if (result.book === null || result.chapter === null) {
          setStatus('notFound')
          return
        }
        const initialDoc =
          result.draft !== null
            ? JSON.stringify(result.draft.documentJson, null, 2)
            : result.publishedRevision !== null
              ? JSON.stringify(result.publishedRevision.documentJson, null, 2)
              : skeletonDocument(result.book.templateKey)
        const initialTrans = initialTranslationTexts(result)
        setDocumentText(initialDoc)
        setTranslationTexts(initialTrans)
        setSelectedTranslationLang(Object.keys(initialTrans)[0] ?? 'vi')
        setSavedHash(result.draft?.candidateHash ?? null)
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [chapterId, ebookId, tick])

  const templateKey = studio?.book?.templateKey ?? ''

  useEffect(() => {
    if (templateKey === '') return
    let cancelled = false
    void loadVolumeDefinition(templateKey).then((volume) => {
      if (!cancelled) setLoadedVolume(volume)
    })
    return () => {
      cancelled = true
    }
  }, [templateKey])

  const previousPublishedDoc = useMemo((): EbookChapterDocument | null => {
    if (studio?.publishedRevision === null || studio?.publishedRevision === undefined) return null
    const migrated = migrateEbookDocument(studio.publishedRevision.documentJson)
    return migrated.ok ? migrated.document : null
  }, [studio])

  const deletedIds = useMemo(() => historicalDeletedIds(studio?.revisionDocuments ?? []), [studio])
  const previousPublishedTranslations = useMemo(
    () =>
      studio === null || Object.keys(studio.publishedTranslationsByLangId).length === 0
        ? undefined
        : translationsByLanguageCode(studio.publishedTranslationsByLangId, studio.languages),
    [studio],
  )
  const languageContext = useMemo(() => (studio === null ? null : studioLanguageContext(studio)), [studio])
  const minTemplateVersion = loadedVolume === null ? null : formatMinTemplateVersion(loadedVolume.templateVersion)

  const validation = useMemo(
    () =>
      validateChapterDraft({
        documentText,
        translationTextsByKey: translationTexts,
        expectedTemplateKey: templateKey,
        previousPublishedDoc,
        previousPublishedTranslations,
        historicalDeletedIds: deletedIds,
        visibleLanguageCodes: languageContext?.visibleLanguageCodes,
        languageCodeByKey: languageContext?.languageCodeByKey,
      }),
    [deletedIds, documentText, languageContext, previousPublishedDoc, previousPublishedTranslations, templateKey, translationTexts],
  )

  useEffect(() => {
    const doc = validation.document
    if (doc === null || minTemplateVersion === null) return
    const controller = new AbortController()
    void computeCandidateHash({
      schemaVersion: doc.schemaVersion,
      minTemplateVersion,
      document: doc,
      translations: validation.translations,
      mediaAssetIds: validation.mediaAssetIds,
    }).then((hash) => {
      if (!controller.signal.aborted) setHashEntry({ doc, hash })
    })
    return () => {
      controller.abort()
    }
  }, [minTemplateVersion, validation.document, validation.mediaAssetIds, validation.translations])

  const sourceTranslations = useMemo(
    () => normaliseLanguageKeys(validation.translations, languageContext?.languageCodeByKey ?? {}),
    [languageContext, validation.translations],
  )
  const candidateHash = validation.document !== null && hashEntry?.doc === validation.document ? hashEntry.hash : ''
  const hasUnsavedChanges = candidateHash === '' || savedHash !== candidateHash
  const media = useAdminChapterMedia(chapterId, validation.mediaAssetIds)

  const setTranslationText = useCallback((langKey: string, value: string) => {
    setTranslationTexts((prev) => ({ ...prev, [langKey]: value }))
  }, [])
  const toggleTranslation = useCallback(() => setShowTranslation((prev) => !prev), [])

  const saveDraft = useCallback(async (): Promise<boolean> => {
    const client = getSupabaseClient()
    if (client === null || !validation.canSave || validation.document === null || minTemplateVersion === null) return false
    setSaving(true)
    try {
      const hash = await computeCandidateHash({
        schemaVersion: validation.document.schemaVersion,
        minTemplateVersion,
        document: validation.document,
        translations: validation.translations,
        mediaAssetIds: validation.mediaAssetIds,
      })
      await saveChapterDraft(client, {
        chapterId,
        schemaVersion: validation.document.schemaVersion,
        minTemplateVersion,
        documentJson: validation.document,
        draftTranslationsJson: validation.translations,
        mediaAssetIds: validation.mediaAssetIds,
        candidateHash: hash,
      })
      setHashEntry({ doc: validation.document, hash })
      setSavedHash(hash)
      toast.add({ title: t('ebooks.admin.chapter.draftSaved'), type: 'success' })
      return true
    } catch {
      toast.add({ title: t('ebooks.admin.saveError'), type: 'error', priority: 'high' })
      return false
    } finally {
      setSaving(false)
    }
  }, [chapterId, minTemplateVersion, t, toast, validation])

  const publish = useCallback(async (): Promise<boolean> => {
    const client = getSupabaseClient()
    if (client === null || studio?.chapter === null || studio?.chapter === undefined) return false
    if (!validation.canPublish || validation.document === null || minTemplateVersion === null) return false
    setPublishing(true)
    setConflictError(false)
    try {
      const hash = await computeCandidateHash({
        schemaVersion: validation.document.schemaVersion,
        minTemplateVersion,
        document: validation.document,
        translations: validation.translations,
        mediaAssetIds: validation.mediaAssetIds,
      })
      if (savedHash === null || savedHash !== hash) {
        toast.add({ title: t('ebooks.admin.chapter.saveDraftBeforePublish'), type: 'info' })
        return false
      }
      if (validation.mediaAssetIds.length > 0) {
        const freshStatuses = await loadMediaAssetStatuses(client, validation.mediaAssetIds)
        const missingMediaIds = validation.mediaAssetIds.filter((id) => freshStatuses[id] === 'missing')
        if (missingMediaIds.length > 0) {
          toast.add({
            title: t('ebooks.admin.chapter.missingMediaError', { count: missingMediaIds.length }),
            type: 'error',
            priority: 'high',
          })
          return false
        }
        const draftMediaIds = validation.mediaAssetIds.filter((id) => freshStatuses[id] === 'draft')
        if (draftMediaIds.length > 0) {
          const mediaResults = await runBoundedQueue(draftMediaIds, MAX_UPLOAD_CONCURRENCY, (id) =>
            publishMedia(client, id),
          )
          const failed = mediaResults.find((item) => item.status === 'rejected')
          if (failed !== undefined) throw failed.reason
        }
      }
      const idempotencyKey = `publish:${chapterId}:${studio.chapter.publishedRevisionId ?? 'initial'}:${hash}`
      await publishChapterRevision(client, {
        chapterId,
        expectedPublishedRevisionId: studio.chapter.publishedRevisionId,
        candidateHash: hash,
        idempotencyKey,
        audioTracks: validation.audioTrackSlots,
      })
      toast.add({ title: t('ebooks.admin.chapter.published'), type: 'success' })
      reload()
      return true
    } catch (error) {
      if (isConflictError(error)) {
        setConflictError(true)
        toast.add({ title: t('ebooks.admin.chapter.conflictTitle'), type: 'error', priority: 'high' })
      } else if (translationSourceRefusal(error) !== null) {
        toast.add({ title: t('ebooks.admin.chapter.translationSourceRefused'), type: 'error', priority: 'high' })
        reload()
      } else {
        toast.add({ title: t('ebooks.admin.saveError'), type: 'error', priority: 'high' })
      }
      return false
    } finally {
      setPublishing(false)
    }
  }, [chapterId, minTemplateVersion, reload, savedHash, studio, t, toast, validation])

  return {
    status,
    studio,
    documentText,
    translationTexts,
    selectedTranslationLang,
    validation,
    sourceTranslations,
    candidateHash,
    hasUnsavedChanges,
    mediaStatuses: media.mediaStatuses,
    uploadedMediaIds: media.uploadedMediaIds,
    signedMediaUrls: media.signedMediaUrls,
    loadedVolume,
    previewMode,
    showTranslation,
    saving,
    publishing,
    uploading: media.uploading,
    conflictError,
    setDocumentText,
    setTranslationText,
    setSelectedTranslationLang,
    setPreviewMode,
    toggleTranslation,
    uploadChapterImages: media.uploadChapterImages,
    saveDraft,
    publish,
    reload,
  }
}
