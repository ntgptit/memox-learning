import type { EbookRuntimeHost } from '@memox/ebook-templates/renderer'
import { useNavigate, useParams } from '@tanstack/react-router'
import { useMemo } from 'react'
import { useIntl } from 'react-intl'

import { useAuth } from '@/features/auth'
import { usePreferenceValues, useSavePreference } from '@/features/preferences'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useFrameTitle } from '@/shared/hooks/use-frame-title'
import { useT } from '@/shared/hooks/use-t'

import { buildDocumentMediaMetaResolver } from '../domain/ebook-media-meta'

import type { AudioElementLike } from '../hooks/use-ebook-audio'
import { useEbookFontScale } from '../hooks/use-ebook-font-scale'
import { useEbookReader } from '../hooks/use-ebook-reader'
import { EBOOK_HOST_CONTROLS, EBOOK_HOST_MESSAGE_MAP } from './ebook-host-config'
import { EbookReaderView } from '../ui/ebook-reader-view'

export interface EbookReaderScreenProps {
  ebookId?: string
  chapterId?: string
  createAudio?: () => AudioElementLike
  fetchUrls?: (ids: readonly string[]) => Promise<Record<string, string>>
}

export function EbookReaderScreen({
  ebookId: propEbookId,
  chapterId: propChapterId,
  createAudio,
  fetchUrls,
}: EbookReaderScreenProps = {}) {
  const t = useT()
  const { locale } = useIntl()
  const navigate = useNavigate()
  const params = useParams({ strict: false }) as { ebookId?: string; chapterId?: string }
  const ebookId = propEbookId ?? params.ebookId ?? ''
  const chapterId = propChapterId ?? params.chapterId ?? ''

  const reader = useEbookReader({ ebookId, chapterId, createAudio, fetchUrls })
  const font = useEbookFontScale()
  const database = useLocalDatabase()
  const { state: auth } = useAuth()
  const ownerId = auth.status === 'signedIn' ? auth.session.user.id : ''
  const liveDatabase = database !== null && typeof database.onChangeWithCallback === 'function' ? database : null
  const prefRead = usePreferenceValues(liveDatabase)
  const savePref = useSavePreference(liveDatabase, ownerId)
  const storedSurface = prefRead.status === 'ready' ? prefRead.data['reader.surface'] : undefined
  const surfaceSync = useMemo(
    () => ({
      stored: storedSurface,
      save: (surface: 'default' | 'sepia', onFailed: () => void) => savePref('reader.surface', surface, onFailed),
    }),
    [savePref, storedSurface],
  )
  useFrameTitle(reader.bundle?.chapter.title)

  const revisionId = reader.bundle?.revision?.id ?? ''

  const resolveMediaMeta = useMemo(
    () => buildDocumentMediaMetaResolver(reader.document, reader.translations, reader.showTranslation),
    [reader.document, reader.showTranslation, reader.translations],
  )

  const host = useMemo((): EbookRuntimeHost | null => {
    if (reader.document === null || reader.bundle === null) return null
    return {
      sessionContext: {
        ebookId,
        chapterId,
        revisionId,
      },
      t: (key, values) => {
        const mapped = EBOOK_HOST_MESSAGE_MAP[key]
        return mapped === undefined ? key : t(mapped, values)
      },
      controls: EBOOK_HOST_CONTROLS,
      resolveMediaUrl: reader.audio.resolveMediaUrl,
      resolveMediaMeta,
      resolveAudioTrackUrl: reader.audio.resolveAudioTrackUrl,
      answers: reader.answers,
      onAnswerChange: reader.onAnswerChange,
      onCheckBlock: reader.onCheckBlock,
      onRequestResetBlock: reader.onRequestResetBlock,
      onResetBlockImmediate: reader.onResetBlockImmediate,
      savedVocabKeys: reader.savedVocabKeys,
      onOpenVocab: reader.onOpenVocab,
      onPlayAudio: (cue) => {
        void reader.audio.playCue(cue)
      },
      onAudioPending: reader.audio.notifyPending,
      audioState: reader.audio.audioState,
      showTranslation: reader.showTranslation,
      translationLang: reader.selectedLanguageCode,
      uiLang: locale,
      translations: reader.translations,
      sourceTranslations: reader.sourceTranslations,
    }
  }, [
    chapterId,
    ebookId,
    locale,
    reader.answers,
    reader.audio,
    reader.bundle,
    reader.document,
    reader.onAnswerChange,
    reader.onCheckBlock,
    reader.onOpenVocab,
    reader.onRequestResetBlock,
    reader.onResetBlockImmediate,
    reader.savedVocabKeys,
    reader.selectedLanguageCode,
    reader.showTranslation,
    reader.sourceTranslations,
    reader.translations,
    resolveMediaMeta,
    revisionId,
    t,
  ])

  const handleSelectChapter = (nextChapterId: string) => {
    void navigate({
      to: '/ebooks/$ebookId/chapters/$chapterId',
      params: { ebookId, chapterId: nextChapterId },
    })
  }

  return (
    <EbookReaderView
      status={reader.status}
      ebookId={ebookId}
      bundle={reader.bundle}
      document={reader.document}
      host={host}
      loadedVolume={reader.loadedVolume}
      templateOutdated={reader.templateOutdated}
      unsupportedBlockCount={reader.unsupportedBlockCount}
      brokenBlockCount={reader.brokenBlockCount}
      availableMediaAssetIds={reader.audio.availableMediaAssetIds}
      availableTrackKeys={reader.audio.availableTrackKeys}
      mode={reader.mode}
      showTranslation={reader.showTranslation}
      hasStudyGuide={reader.hasStudyGuide}
      showStudyGuide={reader.showStudyGuide}
      selectedLanguageId={reader.selectedLanguageId}
      activePageId={reader.activePageId}
      initialTargetPageId={reader.initialTargetPageId}
      offlineStatus={reader.offlineStatus}
      downloadBusy={reader.downloadBusy}
      downloadedOnDevice={reader.downloadedOnDevice}
      font={font}
      surfaceSync={surfaceSync}
      activeVocab={reader.activeVocab}
      personalDecks={reader.personalDecks}
      vocabSaving={reader.vocabSaving}
      onSelectChapter={handleSelectChapter}
      onSelectPage={reader.onSelectPage}
      onSelectLanguage={reader.onSelectLanguage}
      onModeChange={reader.setMode}
      onToggleTranslation={reader.toggleTranslation}
      onToggleStudyGuide={reader.toggleStudyGuide}
      onDownloadOffline={reader.onDownloadOffline}
      onCloseVocab={reader.onCloseVocab}
      onSaveVocab={reader.onSaveVocab}
      onRetry={reader.retry}
    />
  )
}
