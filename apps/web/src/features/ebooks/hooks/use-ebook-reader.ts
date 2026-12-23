import { loadVolumeDefinition } from '@memox/ebook-templates/registry'
import type {
  EbookAnswerState,
  EbookVolumeDefinition,
  EbookVocabRef,
} from '@memox/ebook-templates/renderer'
import {
  extractMediaAssetIds,
  type EbookAnswerValue,
  type EbookChapterDocument,
} from '@memox/ebook-templates/schema'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { useAuth } from '@/features/auth'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'

import type { PersonalVocabDeck } from '../data/ebook-vocab-cards'
import {
  isTemplateOutdated,
  readerStatusOf,
  replacedBlockCounts,
  reportReplacedBlocks,
  resolveChapterDocument,
} from '../domain/ebook-document-gate'
import type { EbookChapterBundle } from '../domain/ebook-models'
import { translationsByLanguageCode } from '../domain/translation-source-validation'

import { useEbookAnswers } from './use-ebook-answers'
import { useEbookAudio, type AudioElementLike, type EbookAudioController } from './use-ebook-audio'
import { useEbookChapterSource } from './use-ebook-chapter-source'
import { ebookLanguageStorageKey } from './use-ebook-detail'
import { useEbookOfflineDownload } from './use-ebook-offline-download'
import { useEbookReadingAnchor } from './use-ebook-reading-anchor'
import { useEbookVocab } from './use-ebook-vocab'
import { useSelectedPageScroll } from './use-selected-page-scroll'

const EMPTY_TRANSLATIONS: Record<string, string> = {}
const EMPTY_SOURCE_TRANSLATIONS: Record<string, Readonly<Record<string, string>>> = {}
const VOLUME_CACHE = new Map<string, EbookVolumeDefinition>()

export interface UseEbookReaderOptions {
  ebookId: string
  chapterId: string
  createAudio?: () => AudioElementLike
  fetchUrls?: (ids: readonly string[]) => Promise<Record<string, string>>
}

export interface UseEbookReaderResult {
  status: 'loading' | 'ready' | 'notFound' | 'offline' | 'syncing' | 'error' | 'needsAppUpdate' | 'invalidDocument'
  bundle: EbookChapterBundle | null
  document: EbookChapterDocument | null
  loadedVolume: EbookVolumeDefinition | null
  templateOutdated: boolean
  unsupportedBlockCount: number
  brokenBlockCount: number
  mode: 'crafted' | 'reading'
  setMode: (next: 'crafted' | 'reading') => void
  showTranslation: boolean
  toggleTranslation: () => void
  hasStudyGuide: boolean
  showStudyGuide: boolean
  toggleStudyGuide: () => void
  selectedLanguageId: number | null
  selectedLanguageCode: string | undefined
  onSelectLanguage: (languageId: number) => void
  translations: Readonly<Record<string, string>>
  sourceTranslations: Readonly<Record<string, Readonly<Record<string, string>>>>
  activePageId: string | null
  initialTargetPageId: string | null
  onSelectPage: (pageId: string | null) => void
  answers: Readonly<Record<string, EbookAnswerState>>
  onAnswerChange: (ref: { blockId: string; itemId: string; exerciseVersion: number }, value: EbookAnswerValue) => void
  onCheckBlock: (ref: { blockId: string; exerciseVersion: number }) => void
  onRequestResetBlock: (ref: { blockId: string; exerciseVersion: number }) => void
  onResetBlockImmediate: (ref: { blockId: string; exerciseVersion: number }) => void
  audio: EbookAudioController
  offlineStatus: 'offline' | 'online'
  downloadBusy: boolean
  downloadedOnDevice: boolean
  onDownloadOffline: () => void
  activeVocab: EbookVocabRef | null
  savedVocabKeys: ReadonlySet<string>
  personalDecks: PersonalVocabDeck[]
  vocabSaving: boolean
  onOpenVocab: (entry: EbookVocabRef) => void
  onCloseVocab: () => void
  onSaveVocab: (deckId: string | null) => void
  retry: () => void
}

function readPreferredLanguageId(ebookId: string): number | null {
  try {
    const raw = window.localStorage.getItem(ebookLanguageStorageKey(ebookId))
    if (raw === null) return null
    const parsed = Number(raw)
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null
  } catch {
    return null
  }
}

export function useEbookReader({
  ebookId,
  chapterId,
  createAudio,
  fetchUrls,
}: UseEbookReaderOptions): UseEbookReaderResult {
  const database = useLocalDatabase()
  const { state: auth } = useAuth()
  const userId = auth.status === 'signedIn' ? auth.session.user.id : null

  const [attempt, setAttempt] = useState(0)
  const [mode, setMode] = useState<'crafted' | 'reading'>('crafted')
  const [showTranslation, setShowTranslation] = useState(true)
  const [showStudyGuide, setShowStudyGuide] = useState(true)
  const [pickedLanguage, setPickedLanguage] = useState<{ ebookId: string; languageId: number | null }>(() => ({
    ebookId,
    languageId: readPreferredLanguageId(ebookId),
  }))
  const [pageState, setPageState] = useState<{ chapterId: string; pageId: string | null }>({ chapterId, pageId: null })
  const [volumeEntry, setVolumeEntry] = useState<{ key: string; definition: EbookVolumeDefinition } | null>(null)

  const { sourceStatus, bundle, storedAnswerRows, offlineStatus, downloadedOnDevice } = useEbookChapterSource(
    ebookId,
    chapterId,
    attempt,
  )

  const documentGate = useMemo(() => resolveChapterDocument(bundle?.revision?.documentJson), [bundle?.revision?.documentJson])
  const document = documentGate.state === 'ready' ? documentGate.document : null
  const hasStudyGuide = useMemo(
    () =>
      document?.pages.some(
        (page) => page.studyGuideMode !== undefined || (page.evidenceLinks !== undefined && page.evidenceLinks.length > 0),
      ) ?? false,
    [document],
  )
  const replacedCounts = replacedBlockCounts(documentGate)
  const unsupportedBlockCount = replacedCounts.unsupported
  const brokenBlockCount = replacedCounts.broken
  const revisionId = bundle?.revision?.id ?? null
  useEffect(() => {
    reportReplacedBlocks(chapterId, revisionId, documentGate)
  }, [chapterId, revisionId, documentGate])

  const templateKey = document?.templateKey ?? bundle?.ebook.templateKey ?? null

  useEffect(() => {
    if (templateKey === null) return
    const cached = VOLUME_CACHE.get(templateKey)
    if (cached !== undefined) return
    const controller = new AbortController()
    void loadVolumeDefinition(templateKey)
      .then((definition) => {
        if (definition !== null) VOLUME_CACHE.set(templateKey, definition)
        if (!controller.signal.aborted && definition !== null) {
          setVolumeEntry({ key: templateKey, definition })
        }
      })
      .catch(() => undefined)
    return () => {
      controller.abort()
    }
  }, [templateKey])

  const loadedVolume =
    templateKey === null
      ? null
      : (VOLUME_CACHE.get(templateKey) ?? (volumeEntry?.key === templateKey ? volumeEntry.definition : null))
  const activePageId = pageState.chapterId === chapterId ? pageState.pageId : null
  useSelectedPageScroll(activePageId)
  const templateOutdated = isTemplateOutdated(bundle?.revision?.minTemplateVersion, loadedVolume?.templateVersion ?? null)

  const mediaAssetIds = useMemo(() => (document === null ? [] : extractMediaAssetIds(document)), [document])
  const audio = useEbookAudio({
    tracks: bundle?.audioTracks ?? [],
    mediaAssetIds,
    createAudio,
    fetchUrls,
  })

  const activePickedLanguageId =
    pickedLanguage.ebookId === ebookId ? pickedLanguage.languageId : readPreferredLanguageId(ebookId)

  const selectedLanguageId = useMemo(() => {
    const langs = bundle?.translationLanguages ?? []
    if (langs.length === 0) return null
    if (activePickedLanguageId !== null && langs.some((item) => item.languageId === activePickedLanguageId)) {
      return activePickedLanguageId
    }
    return langs[0]?.languageId ?? null
  }, [activePickedLanguageId, bundle?.translationLanguages])

  const selectedLanguageCode = useMemo(() => {
    const match = bundle?.translationLanguages.find((item) => item.languageId === selectedLanguageId)
    return match?.code
  }, [bundle?.translationLanguages, selectedLanguageId])

  const translations = useMemo(() => {
    if (bundle === null || selectedLanguageId === null) return EMPTY_TRANSLATIONS
    return bundle.translationsByLanguageId[selectedLanguageId] ?? EMPTY_TRANSLATIONS
  }, [bundle, selectedLanguageId])

  const sourceTranslations = useMemo(() => {
    if (bundle === null) return EMPTY_SOURCE_TRANSLATIONS
    const languages = bundle.translationLanguages.map((lang) => ({ id: lang.languageId, code: lang.code }))
    return translationsByLanguageCode(bundle.translationsByLanguageId, languages)
  }, [bundle])

  const onSelectLanguage = useCallback(
    (languageId: number) => {
      setPickedLanguage({ ebookId, languageId })
      try {
        window.localStorage.setItem(ebookLanguageStorageKey(ebookId), String(languageId))
      } catch {
        return
      }
    },
    [ebookId],
  )

  const download = useEbookOfflineDownload(ebookId, templateKey)

  const { persistPageAnchor, initialTargetPageId } = useEbookReadingAnchor({
    database,
    userId,
    ebookId,
    chapterId,
    revisionId: bundle?.revision?.id ?? null,
    document,
    savedProgress: bundle?.chapterProgress ?? null,
  })

  const onSelectPage = useCallback(
    (pageId: string | null) => {
      setPageState({ chapterId, pageId })
      persistPageAnchor(pageId)
    },
    [chapterId, persistPageAnchor],
  )

  const answerState = useEbookAnswers({
    database,
    userId,
    ebookId,
    chapterId,
    revisionId: bundle?.revision?.id,
    document,
    storedAnswerRows,
    offlineStatus,
    availableMediaAssetIds: audio.availableMediaAssetIds,
    availableTrackKeys: audio.availableTrackKeys,
  })

  const vocabPair = useMemo(() => {
    if (bundle === null) return null
    const secondId = selectedLanguageId ?? bundle.translationLanguages[0]?.languageId ?? null
    if (secondId === null) return null
    return { firstLanguageId: bundle.ebook.sourceLanguageId, secondLanguageId: secondId }
  }, [bundle, selectedLanguageId])

  const vocab = useEbookVocab(bundle?.ebook.title ?? null, vocabPair)

  const status: UseEbookReaderResult['status'] =
    sourceStatus !== 'ready'
      ? sourceStatus
      : templateOutdated && documentGate.state === 'invalid'
        ? 'needsAppUpdate'
        : readerStatusOf(documentGate)

  return {
    status,
    bundle,
    document,
    loadedVolume,
    templateOutdated,
    unsupportedBlockCount,
    brokenBlockCount,
    mode: templateOutdated ? 'reading' : mode,
    setMode,
    showTranslation,
    toggleTranslation: () => setShowTranslation((prev) => !prev),
    hasStudyGuide,
    showStudyGuide,
    toggleStudyGuide: () => setShowStudyGuide((prev) => !prev),
    selectedLanguageId,
    selectedLanguageCode,
    onSelectLanguage,
    translations,
    sourceTranslations,
    activePageId,
    initialTargetPageId,
    onSelectPage,
    ...answerState,
    audio,
    offlineStatus,
    downloadBusy: download.phase === 'downloading',
    downloadedOnDevice,
    onDownloadOffline: download.start,
    ...vocab,
    retry: () => setAttempt((prev) => prev + 1),
  }
}
