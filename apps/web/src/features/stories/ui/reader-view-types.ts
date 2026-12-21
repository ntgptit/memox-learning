import type { ReactNode } from 'react'

import type { ReaderAppearanceControls } from '../hooks/use-reader-preferences'
import type { PanelAnchor, ReaderLayout, ReaderTab } from '../hooks/use-reader-panel'
import type { ReaderBlocksProps } from './reader-blocks'

export interface ReaderChapterLink {
  id: string
  number: number
}

export interface ReaderTocChapter {
  id: string
  number: number
  title: string
}

export interface ReaderTocProps {
  chapters: readonly ReaderTocChapter[]
  currentChapterId: string
  coverUrl?: string
  illustrationKey: number | null
  libraryBusy: boolean
  onToggleLibrary: () => void
}

export interface ReaderPanelProps {
  layout: ReaderLayout
  open: boolean
  tab: ReaderTab
  anchor: PanelAnchor
  onTabChange: (tab: ReaderTab) => void
  onToggle: (tab: 'words' | 'comments') => void
  onClose: () => void
  onSheetClosed: () => void
  lookup: ReactNode
  words: ReactNode
  commentsTitle: string
  comments: ReactNode
  announcement: string
}

export interface ReaderViewProps {
  storyId: string
  status: 'loading' | 'error' | 'notFound' | 'offline' | 'ready'
  storyTitle: string
  chapterTitle: string
  number: number
  total: number
  chapterProgress: number
  inLibrary: boolean
  onAddToLibrary: () => void
  onRetry: () => void
  hasTranslations: boolean
  translationsShown: boolean
  onTranslationsChange: (shown: boolean) => void
  font: { canSmaller: boolean; canLarger: boolean; onSmaller: () => void; onLarger: () => void } | null
  appearance?: ReaderAppearanceControls
  toc?: ReaderTocProps
  onScrub?: (ratio: number) => void
  liked: boolean | null
  likeBusy: boolean
  onLike: () => void
  previous: ReaderChapterLink | null
  next: ReaderChapterLink | null
  isCompleted: boolean
  chapterCommentCount: number
  onOpenChapterComments: () => void
  blocks: ReaderBlocksProps
  panel: ReaderPanelProps
  chapterComments?: ReactNode
}
