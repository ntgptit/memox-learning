import { useLocation, useParams } from '@tanstack/react-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useAuth } from '@/features/auth'
import { usePublishedMediaUrls } from '@/features/media'
import { useCardFontControls } from '@/features/study'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { CardFontContext } from '@/shared/hooks/use-card-font'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { warmLiveRead } from '@/shared/hooks/use-live-read'
import { useIsMobile } from '@/shared/hooks/use-mobile'
import { useT } from '@/shared/hooks/use-t'
import { CARD_FONT_MODIFIER_MAX, CARD_FONT_MODIFIER_MIN } from '@/shared/lib/card-font'

import { readLocalParagraphs } from '../data/story-repository'

import { anchorBlocksOf } from '../domain/reading-anchor'
import { chapterResumePosition, openAtStart, type ChapterPlaces, type ReadingPosition } from '../domain/reading-position'
import { hasTranslations } from '../domain/story-blocks'
import { chapterPlace, imageAssetIdsOf } from '../domain/story-reading'
import { wordPairOf } from '../domain/story-words'
import { useAddStoryWords } from '../hooks/use-add-story-words'
import { useChapterBlocks } from '../hooks/use-chapter-blocks'
import { useReadingLanguage } from '../hooks/use-reading-language'
import { useChapterLike } from '../hooks/use-chapter-like'
import { useCommentCounts } from '../hooks/use-comment-counts'
import { useLibraryToggle } from '../hooks/use-library-toggle'
import { blockAnchorId } from '../hooks/reading-anchor-dom'
import { useOpenAtTop } from '../hooks/use-open-at-top'
import { useReaderPanel, type ReaderLayout } from '../hooks/use-reader-panel'
import { useReaderPreferences } from '../hooks/use-reader-preferences'
import { useReadingAnchor } from '../hooks/use-reading-anchor'
import { useSaveShortcut } from '../hooks/use-save-shortcut'
import { useSavedPosition } from '../hooks/use-saved-position'
import { useSavedStoryWords } from '../hooks/use-saved-story-words'
import { useResumeNotice } from '../hooks/use-resume-notice'
import { useStoryDetail } from '../hooks/use-story-detail'
import { useStoryFacets } from '../hooks/use-story-facets'
import { useStoryLibrary } from '../hooks/use-story-library'
import { useTranslationToggle } from '../hooks/use-translation-toggle'
import { AddWordsDialog } from '../ui/add-words-dialog'
import { CHAPTER_COMMENTS_ID, ReaderView } from '../ui/reader-view'
import { ReaderWords } from '../ui/reader-words'
import { TermCard, type TermSaving } from '../ui/term-card'

import { chapterTermsOf, commentableNumbers, readerTermOf, termKeysOf, type ReaderTerm } from './reader-model'
import { StoryComments } from './story-comments'
import { StoryPageComments } from './story-page-comments'

const NO_BLOCKS: never[] = []
const NO_PLACES: ChapterPlaces = {}

export function StoryReaderScreen() {
  const { storyId, chapterId } = useParams({ from: '/_app/stories/$storyId/chapters/$chapterId' })
  const [attempt, setAttempt] = useState(0)
  return <StoryReaderContent key={`${chapterId}:${attempt}`} storyId={storyId} chapterId={chapterId} onRetry={() => setAttempt((count) => count + 1)} />
}

function useReaderLayout(): ReaderLayout {
  const docked = useFormFactor('page') === 'desktop'
  const phone = useIsMobile()
  return docked ? 'docked' : phone ? 'sheet' : 'floating'
}

function StoryReaderContent({ storyId, chapterId, onRetry }: { storyId: string; chapterId: string; onRetry: () => void }) {
  const t = useT()
  const database = useLocalDatabase()
  const { state: auth } = useAuth()
  const ownerId = auth.status === 'signedIn' ? auth.session.user.id : ''
  const detail = useStoryDetail(storyId)
  const facets = useStoryFacets()
  const translationLanguages = detail.status === 'ready' ? (detail.data?.translationLanguages ?? []) : null
  const { language: readingLanguage, reading } = useReadingLanguage(translationLanguages)
  const chapter = useChapterBlocks(chapterId, readingLanguage)
  const library = useStoryLibrary()
  const libraryToggle = useLibraryToggle()
  const translation = useTranslationToggle(storyId)
  const like = useChapterLike(storyId, chapterId)
  const counts = useCommentCounts(chapterId)
  const font = useCardFontControls(database, ownerId)
  const appearance = useReaderPreferences(database, ownerId)
  const layout = useReaderLayout()
  const panel = useReaderPanel(layout)
  const [shownParagraphs, setShownParagraphs] = useState<ReadonlySet<string>>(new Set())

  const story = detail.status === 'ready' ? detail.data : null
  const blocks = chapter.status === 'ready' ? chapter.blocks : NO_BLOCKS
  const coverAssetId = story?.story.coverAssetId ?? null
  const imageUrls = usePublishedMediaUrls(useMemo(() => [...imageAssetIdsOf(blocks), coverAssetId], [blocks, coverAssetId]))
  const place = chapterPlace(story?.chapters ?? [], chapterId)
  const languages = facets.status === 'ready' ? facets.data.allLanguages : []
  const lang = languages.find((language) => language.id === story?.story.textLanguageId)?.code ?? ''
  const translationLang = reading?.code ?? ''
  const numbers = useMemo(() => commentableNumbers(blocks), [blocks])
  const chapterTerms = useMemo(() => chapterTermsOf(blocks, numbers), [blocks, numbers])
  const storyInfo = story?.story ?? null
  const pair = useMemo(() => (storyInfo === null ? null : wordPairOf(storyInfo, reading)), [storyInfo, reading])
  const source = storyInfo === null ? null : { title: storyInfo.title, pair }
  const saved = useSavedStoryWords(source)
  const addWords = useAddStoryWords(source)

  const anchorBlocks = useMemo(() => (chapter.status === 'ready' && story !== null ? anchorBlocksOf(chapter.blocks, chapter.positions) : null), [chapter, story])
  const { savePosition } = library
  const saveHere = useCallback((position: ReadingPosition) => savePosition(storyId, position), [savePosition, storyId])
  const savedPosition = useSavedPosition({ userId: ownerId, storyId, stored: story?.position ?? null, save: saveHere })
  const chapterPlaces = story?.chapterPlaces
  const chapterStartAt = useLocation({ select: (location) => location.state.chapterStartAt })
  const resumeHere = useMemo(
    () => openAtStart(chapterResumePosition(savedPosition.position, chapterPlaces ?? NO_PLACES, chapterId), chapterId, chapterStartAt),
    [savedPosition.position, chapterPlaces, chapterId, chapterStartAt],
  )
  useOpenAtTop(chapterId)
  const anchor = useReadingAnchor({ chapterId, blocks: anchorBlocks, position: resumeHere, save: savedPosition.save })
  const resumeTint = useResumeNotice(anchor, t('story.reader.resumed'), t('story.reader.fromStart'))

  const termKeys = useMemo(() => termKeysOf(blocks), [blocks])
  const { isSaved, save } = saved
  const savedTermIds = useMemo(() => new Set([...termKeys].filter(([, key]) => isSaved(key)).map(([id]) => id)), [termKeys, isSaved])
  const activeTerm = panel.term
  const term = useMemo(() => {
    const block = activeTerm === null ? undefined : blocks.find((candidate) => candidate.id === activeTerm.blockId)
    return activeTerm === null || block === undefined ? null : readerTermOf(block, activeTerm.termId)
  }, [activeTerm, blocks])
  const savingOf = (shown: ReaderTerm): TermSaving | null => {
    const word = shown.storyWord
    if (word === null || !saved.canSave) return null
    return {
      saved: isSaved(word.key),
      deckName: saved.deckName,
      shortcut: layout !== 'sheet',
      onSave: () => save(word),
      onChooseDeck: () => {
        panel.closeTerm(shown.id)
        panel.close()
        addWords.open([word])
      },
    }
  }
  const shownWord = term !== null && (panel.floating || (panel.open && panel.tab === 'lookup')) ? term.storyWord : null
  useSaveShortcut(layout === 'sheet' || shownWord === null || !saved.canSave || isSaved(shownWord.key) ? null : () => save(shownWord))

  const goAfterSheet = useRef<string | null>(null)
  const goTo = (blockId: string) => {
    if (layout !== 'docked') {
      goAfterSheet.current = blockId
      panel.close()
      return
    }
    panel.anchorTo(blockId)
    anchor.jumpTo(blockId)
  }
  const onSheetClosed = () => {
    const blockId = goAfterSheet.current
    goAfterSheet.current = null
    if (blockId !== null) window.setTimeout(() => anchor.jumpTo(blockId), 0)
  }
  const lookup =
    term === null ? (
      <p className="text-muted-foreground type-body">{t('story.reader.lookupEmpty')}</p>
    ) : (
      <TermCard term={term} lang={lang} saving={savingOf(term)} place={{ number: numbers.get(term.blockId) ?? 0, onGo: () => goTo(term.blockId) }} />
    )

  const thread = panel.thread
  const threadBlock = thread === null ? undefined : blocks.find((block) => block.id === thread)
  const modifier = font.modifierOf(lang)
  const status =
    detail.status === 'error' || chapter.status === 'error'
      ? 'error'
      : detail.status === 'loading' || chapter.status === 'loading'
        ? 'loading'
        : story === null || place.current === null
          ? 'notFound'
          : chapter.status === 'offline'
            ? 'offline'
            : 'ready'

  const onScrub = useCallback(
    (ratio: number) => {
      const clamped = Math.min(1, Math.max(0, ratio))
      const scrollable = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      window.scrollTo({ top: Math.round(scrollable * clamped), behavior: 'auto' })
    },
    [],
  )
  const tocChapters = useMemo(
    () => (story?.chapters ?? []).map((item, index) => ({ id: item.id, number: index + 1, title: item.title })),
    [story?.chapters],
  )
  const readingLanguageReady = readingLanguage?.status === 'ready'
  const readingLanguageId = readingLanguage?.status === 'ready' ? readingLanguage.id : null
  const nextChapterId = place.next?.id ?? null
  const previousChapterId = place.previous?.id ?? null

  useEffect(() => {
    if (database === null || typeof database.getAll !== 'function' || !readingLanguageReady) return
    for (const neighborId of [nextChapterId, previousChapterId]) {
      if (neighborId === null) continue
      const key = `stories:chapter:${neighborId}:${readingLanguageId ?? ''}`
      void warmLiveRead(database, key, (db) => readLocalParagraphs(db, neighborId, readingLanguageId))
    }
  }, [database, readingLanguageReady, readingLanguageId, nextChapterId, previousChapterId])

  return (
    <CardFontContext value={font.modifierOf}>
      <ReaderView
        storyId={storyId}
        status={status}
        storyTitle={story?.story.title ?? ''}
        chapterTitle={place.current?.title ?? ''}
        number={place.number}
        total={story?.chapters.length ?? 0}
        chapterProgress={anchor.progress}
        inLibrary={story?.story.inLibrary ?? false}
        onAddToLibrary={() => void libraryToggle.toggle(storyId, false)}
        onRetry={onRetry}
        hasTranslations={pair !== null && hasTranslations(blocks)}
        translationsShown={translation.shown}
        onTranslationsChange={translation.setShown}
        font={
          font.ready
            ? {
                canSmaller: modifier > CARD_FONT_MODIFIER_MIN,
                canLarger: modifier < CARD_FONT_MODIFIER_MAX,
                onSmaller: () => font.setModifier(lang, modifier - 1),
                onLarger: () => font.setModifier(lang, modifier + 1),
              }
            : null
        }
        appearance={appearance}
        toc={
          story === null
            ? undefined
            : {
                chapters: tocChapters,
                currentChapterId: chapterId,
                coverUrl: coverAssetId === null ? undefined : imageUrls[coverAssetId],
                illustrationKey: story.story.illustrationKey,
                libraryBusy: libraryToggle.busy,
                onToggleLibrary: () => void libraryToggle.toggle(storyId, story.story.inLibrary),
              }
        }
        onScrub={onScrub}
        liked={like.isLiked}
        likeBusy={like.busy}
        onLike={like.toggle}
        previous={place.previous === null ? null : { id: place.previous.id, number: place.number - 1 }}
        next={place.next === null ? null : { id: place.next.id, number: place.number + 1 }}
        isCompleted={story?.story.isCompleted ?? false}
        chapterCommentCount={counts.counts?.chapter ?? 0}
        onOpenChapterComments={() => document.getElementById(CHAPTER_COMMENTS_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        chapterComments={
          <StoryPageComments
            sectionId={CHAPTER_COMMENTS_ID}
            storyId={storyId}
            chapterId={chapterId}
            title={t('story.comments.chapterTitle')}
            onChanged={counts.refresh}
          />
        }
        blocks={{
          blocks,
          lang,
          translationLang,
          translationsShown: translation.shown,
          shownParagraphs,
          onToggleParagraph: (blockId) =>
            setShownParagraphs((current) => {
              const next = new Set(current)
              if (!next.delete(blockId)) next.add(blockId)
              return next
            }),
          counts: counts.counts,
          selectedId: panel.open && panel.tab === 'comments' ? thread : null,
          highlightId: resumeTint,
          onOpenComments: panel.openComments,
          activeTermId: activeTerm?.termId ?? null,
          savedTermIds,
          floating: panel.floating,
          onTermOpenChange: (blockId, termId, open) => (open ? panel.openTerm({ blockId, termId }) : panel.closeTerm(termId)),
          termTitle: term === null ? '' : t('story.term.label', { word: term.word }),
          renderTerm: () => (term === null ? null : <TermCard term={term} lang={lang} saving={savingOf(term)} />),
          imageUrls,
          anchorOf: blockAnchorId,
          lineHeight: appearance.lineHeight,
          fontFamily: appearance.fontFamily,
          inlineComments: appearance.inlineComments,
          inlineTranslations: appearance.inlineTranslations,
        }}
        panel={{
          layout,
          open: panel.open,
          tab: panel.tab,
          anchor: panel.anchor,
          onTabChange: panel.setTab,
          onToggle: panel.toggleTab,
          onClose: panel.close,
          onSheetClosed,
          lookup,
          words: (
            <ReaderWords
              items={chapterTerms}
              lang={lang}
              canSave={saved.canSave}
              isSaved={isSaved}
              onPick={(picked) => panel.pickTerm({ blockId: picked.blockId, termId: picked.id })}
              onSave={(picked) => {
                if (picked.storyWord !== null) save(picked.storyWord)
              }}
            />
          ),
          commentsTitle: thread === null ? t('story.comments.chapterTitle') : t('story.comments.paragraphTitle', { number: numbers.get(thread) ?? 0 }),
          comments: (
            <StoryComments
              key={thread ?? 'chapter'}
              storyId={storyId}
              chapterId={chapterId}
              paragraphId={thread}
              quote={threadBlock !== undefined && 'text' in threadBlock ? threadBlock.text : null}
              composerFirst={layout === 'docked'}
              lang={lang}
              onChanged={counts.refresh}
            />
          ),
          announcement: saved.announcement,
        }}
      />
      <AddWordsDialog
        words={addWords.words}
        decks={addWords.decks}
        deckId={addWords.deckId}
        defaultDeckName={addWords.defaultDeckName}
        busy={addWords.busy}
        onDeckChange={addWords.setDeckId}
        onClose={addWords.close}
        onSubmit={() => void addWords.submit().then((done) => done && addWords.close())}
      />
    </CardFontContext>
  )
}
