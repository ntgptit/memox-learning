import type { EbookRuntimeHost } from '@memox/ebook-templates/renderer'
import { useMemo } from 'react'
import { useIntl } from 'react-intl'

import { useFrameTitle } from '@/shared/hooks/use-frame-title'
import { useT } from '@/shared/hooks/use-t'

import { buildDocumentMediaMetaResolver } from '../domain/ebook-media-meta'

import { useAdminEbookChapter } from '../hooks/use-admin-ebook-chapter'
import { AdminEbookChapterView } from '../ui/admin-ebook-chapter-view'

import { EBOOK_HOST_CONTROLS, EBOOK_HOST_MESSAGE_MAP } from './ebook-host-config'

const EMPTY_ANSWERS: Readonly<Record<string, never>> = {}
const EMPTY_SAVED_VOCAB: ReadonlySet<string> = new Set()
const EMPTY_TRANSLATIONS: Readonly<Record<string, string>> = {}

export function AdminEbookChapterScreen({ ebookId, chapterId }: { ebookId: string; chapterId: string }) {
  const t = useT()
  const { locale } = useIntl()
  const chapter = useAdminEbookChapter(ebookId, chapterId)
  useFrameTitle(chapter.studio?.chapter?.title)

  const availableMediaAssetIds = useMemo(() => {
    const set = new Set<string>()
    for (const [id, status] of Object.entries(chapter.mediaStatuses)) {
      if (status !== 'missing') set.add(id)
    }
    return set
  }, [chapter.mediaStatuses])

  const activeTranslations = useMemo(
    () => chapter.validation.translations[chapter.selectedTranslationLang] ?? EMPTY_TRANSLATIONS,
    [chapter.selectedTranslationLang, chapter.validation.translations],
  )

  const resolveMediaMeta = useMemo(
    () => buildDocumentMediaMetaResolver(chapter.validation.document, activeTranslations, chapter.showTranslation),
    [activeTranslations, chapter.showTranslation, chapter.validation.document],
  )

  const host = useMemo((): EbookRuntimeHost | null => {
    if (chapter.validation.document === null) return null
    return {
      sessionContext: {
        ebookId,
        chapterId,
        revisionId: chapter.studio?.chapter?.publishedRevisionId ?? 'draft',
      },
      t: (key, values) => {
        const mapped = EBOOK_HOST_MESSAGE_MAP[key]
        return mapped === undefined ? key : t(mapped, values)
      },
      controls: EBOOK_HOST_CONTROLS,
      resolveMediaUrl: (assetId) => chapter.signedMediaUrls[assetId] ?? null,
      resolveMediaMeta,
      resolveAudioTrackUrl: () => null,
      answers: EMPTY_ANSWERS,
      onAnswerChange: () => undefined,
      onCheckBlock: () => undefined,
      onRequestResetBlock: () => undefined,
      savedVocabKeys: EMPTY_SAVED_VOCAB,
      onOpenVocab: () => undefined,
      onPlayAudio: () => undefined,
      onAudioPending: () => undefined,
      audioState: { activeCueId: null, status: 'idle' },
      showTranslation: chapter.showTranslation,
      translationLang: chapter.selectedTranslationLang,
      uiLang: locale,
      translations: activeTranslations,
      sourceTranslations: chapter.sourceTranslations,
    }
  }, [
    activeTranslations,
    chapter.sourceTranslations,
    chapter.selectedTranslationLang,
    chapter.showTranslation,
    chapter.signedMediaUrls,
    chapter.studio?.chapter?.publishedRevisionId,
    chapter.validation.document,
    chapterId,
    ebookId,
    locale,
    resolveMediaMeta,
    t,
  ])

  return (
    <AdminEbookChapterView
      status={chapter.status}
      ebookId={ebookId}
      studio={chapter.studio}
      documentText={chapter.documentText}
      translationTexts={chapter.translationTexts}
      selectedTranslationLang={chapter.selectedTranslationLang}
      validation={chapter.validation}
      candidateHash={chapter.candidateHash}
      hasUnsavedChanges={chapter.hasUnsavedChanges}
      mediaStatuses={chapter.mediaStatuses}
      uploadedMediaIds={chapter.uploadedMediaIds}
      host={host}
      loadedVolume={chapter.loadedVolume}
      availableMediaAssetIds={availableMediaAssetIds}
      previewMode={chapter.previewMode}
      showTranslation={chapter.showTranslation}
      saving={chapter.saving}
      publishing={chapter.publishing}
      uploading={chapter.uploading}
      conflictError={chapter.conflictError}
      onDocumentTextChange={chapter.setDocumentText}
      onTranslationTextChange={chapter.setTranslationText}
      onSelectTranslationLang={chapter.setSelectedTranslationLang}
      onPreviewModeChange={chapter.setPreviewMode}
      onToggleTranslation={chapter.toggleTranslation}
      onUploadImages={(files) => { void chapter.uploadChapterImages(files) }}
      onSaveDraft={() => { void chapter.saveDraft() }}
      onPublish={() => { void chapter.publish() }}
      onReload={chapter.reload}
    />
  )
}
