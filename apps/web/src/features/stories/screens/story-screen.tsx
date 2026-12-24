import { useParams } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { useIntl } from 'react-intl'

import { usePublishedMediaUrls } from '@/features/media'
import { useFrameTitle } from '@/shared/hooks/use-frame-title'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'

import { useAddStoryWords } from '../hooks/use-add-story-words'
import { useChapterReset } from '../hooks/use-chapter-reset'
import { useLibraryToggle } from '../hooks/use-library-toggle'
import { useStoryDetail } from '../hooks/use-story-detail'
import { useStoryFacets } from '../hooks/use-story-facets'
import { useReadingLanguage } from '../hooks/use-reading-language'
import { useStoryWords } from '../hooks/use-story-words'
import { AddWordsDialog } from '../ui/add-words-dialog'
import { StoryPageView } from '../ui/story-page-view'
import type { StoryWordsPanelProps } from '../ui/story-words-panel'

import { buildStoryPageModel } from './story-page-model'
import { StoryPageComments } from './story-page-comments'

const WORD_PAGE = 20

function StoryContent({ storyId, onRetry }: { storyId: string; onRetry: () => void }) {
  const t = useT()
  const detail = useStoryDetail(storyId)
  const facets = useStoryFacets()
  const translationLanguages = detail.status === 'ready' ? (detail.data?.translationLanguages ?? []) : null
  const { language: readingLanguage } = useReadingLanguage(translationLanguages)
  const storyWords = useStoryWords(storyId, readingLanguage)
  const { locale } = useIntl()
  const online = useOnlineStatus()
  const library = useLibraryToggle()
  const resetChapter = useChapterReset(storyId)
  const story = detail.status === 'ready' ? detail.data?.story : undefined
  const coverUrls = usePublishedMediaUrls([story?.coverAssetId ?? null])
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const [shown, setShown] = useState(WORD_PAGE)
  const [now] = useState(() => new Date())

  const model = useMemo(() => {
    if (detail.status !== 'ready' || detail.data === null || facets.status !== 'ready') return null
    return buildStoryPageModel({ detail: detail.data, facets: facets.data, coverUrls, now, uiLocale: locale })
  }, [detail, facets, coverUrls, now, locale])
  useFrameTitle(model?.title)
  const addWords = useAddStoryWords(model === null ? null : { title: model.title, pair: model.wordPair })

  const wordList = storyWords.status === 'ready' ? storyWords.data : []
  const words: Omit<StoryWordsPanelProps, 'titleLang'> = {
    status: model?.inLibrary !== true ? 'notInLibrary' : storyWords.status !== 'ready' ? 'loading' : wordList.length === 0 ? 'empty' : 'ready',
    words: wordList,
    picked,
    shown,
    onToggle: (key) =>
      setPicked((current) => {
        const next = new Set(current)
        if (!next.delete(key)) next.add(key)
        return next
      }),
    onPickAll: () => setPicked(new Set(wordList.map((word) => word.key))),
    onPickNone: () => setPicked(new Set()),
    onMore: () => setShown((count) => count + WORD_PAGE),
    onAdd: () => addWords.open(wordList.filter((word) => picked.has(word.key))),
  }

  const failed = detail.status === 'error' || facets.status === 'error'
  const status = failed ? 'error' : detail.status === 'ready' && detail.data === null ? 'notFound' : model === null ? 'loading' : 'ready'
  return (
    <>
      <StoryPageView
        status={status}
        model={model}
        offline={!online}
        libraryBusy={library.busy}
        onToggleLibrary={() => model !== null && void library.toggle(model.id, model.inLibrary)}
        onResetChapter={(chapterId) => void resetChapter(chapterId)}
        onRetry={onRetry}
        words={words}
        comments={model === null ? null : <StoryPageComments storyId={storyId} chapterId={null} title={t('story.comments.storyTitle')} />}
      />
      <AddWordsDialog
        words={addWords.words}
        decks={addWords.decks}
        deckId={addWords.deckId}
        defaultDeckName={addWords.defaultDeckName}
        busy={addWords.busy}
        onDeckChange={addWords.setDeckId}
        onClose={addWords.close}
        onSubmit={() =>
          void addWords.submit().then((done) => {
            if (!done) return
            addWords.close()
            setPicked(new Set())
          })
        }
      />
    </>
  )
}

export function StoryScreen() {
  const { storyId } = useParams({ from: '/_app/stories/$storyId/' })
  const [attempt, setAttempt] = useState(0)
  return <StoryContent key={`${storyId}:${attempt}`} storyId={storyId} onRetry={() => setAttempt((count) => count + 1)} />
}
