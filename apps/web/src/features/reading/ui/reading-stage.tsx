import { buttonVariants } from '@/components/ui/button'
import { EbookHubStage, EbookHubStageSkeleton } from '@/features/ebooks'
import { StoriesHubStage } from '@/features/stories'
import { useT } from '@/shared/hooks/use-t'
import { AppLink, StageNotice, StudyPageLink } from '@/shared/ui'

import type { ReadingStage as ReadingStageModel } from '../screens/reading-model'

export interface ReadingStageProps {
  stage: ReadingStageModel
  bookCovers: Readonly<Record<string, string>>
  onRetry: () => void
}

export function ReadingStage({ stage, bookCovers, onRetry }: ReadingStageProps) {
  const t = useT()
  switch (stage.kind) {
    case 'book': {
      const { coverMediaId } = stage.stage.book
      return <EbookHubStage stage={stage.stage} coverUrl={coverMediaId === null ? undefined : bookCovers[coverMediaId]} />
    }
    case 'story':
      return <StoriesHubStage stage={stage.stage} />
    case 'loading':
      return <EbookHubStageSkeleton />
    case 'error':
      return <StageNotice kind="error" title={t('read.loadErrorTitle')} body={t('read.loadErrorBody')} onRetry={onRetry} />
    case 'empty':
      return <StageNotice title={t('read.emptyTitle')} body={t('read.emptyBody')} illustration="ST-C-READ-EMPTY" action={<StudyPageLink />} />
    case 'libraryEmpty':
      return (
        <StageNotice
          title={t('read.libraryEmptyTitle')}
          body={t('read.libraryEmptyBody')}
          illustration="ST-C-READ-LIBRARY-EMPTY"
          action={
            <AppLink to="/read" data-part="band/btn" data-primary-action="" className={buttonVariants({ size: 'lg', className: 'w-full md:w-auto md:self-start' })}>
              {t('read.browse')}
            </AppLink>
          }
        />
      )
    case 'noLesson':
      return <StageNotice title={t('ebooks.stage.noLessonTitle')} body={t('ebooks.stage.noLessonBody')} illustration="ST-C-READ-EMPTY" action={<StudyPageLink />} />
    case 'allRead':
      return <StageNotice title={t('read.allReadTitle')} body={t('read.emptyBody')} />
  }
}
