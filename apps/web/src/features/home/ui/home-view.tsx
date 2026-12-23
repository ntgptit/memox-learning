import type { ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { BentoGrid, BentoGridItem, StagePageShell } from '@/shared/ui'

import { HomeCurated, HomeExams } from './home-explore-blocks'
import { HomeClasses, HomeDeckTools, HomeStudying } from './home-learning-blocks'
import { HomeNextBlock } from './home-next'
import { HomeProgressTray } from './home-progress-tray'
import { HomeReading } from './home-reading'
import { HomeTopRow } from './home-top-row'
import type { HomeViewData, HomeViewProps } from './home-view-types'

const WRAP = 'mx-auto w-full max-w-312 px-4 md:px-6'
const BAND = 'flex flex-col gap-2.5 px-4 pt-3 pb-4 large-type:max-xl:pt-2 md:gap-2.5 md:px-10 md:pt-4 md:pb-10'
const HEAD_TOOLS = 'order-last basis-full md:order-none md:w-auto md:basis-auto'

export function HomeView({ data }: HomeViewProps) {
  const t = useT()
  if (data.status === 'loading') return <HomeSkeleton />
  if (data.status === 'error') {
    return (
      <div data-launch-state={data.status} className={cn(WRAP, 'py-10')}>
        <Alert variant="destructive">
          <AlertDescription>{t('home.error')}</AlertDescription>
          <AlertAction>
            <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
              {t('common.retry')}
            </Button>
          </AlertAction>
        </Alert>
      </div>
    )
  }
  const ticketed = data.classes !== null && data.classes.length > 0
  const pairs = ticketed ? 'sec-3' : 'sec-2'
  const blocks = contentBlocks(data)
  return (
    <StagePageShell
      surface="stage"
      launchState={data.status}
      bandPart="band"
      trayOffset="compact"
      tray={data.progress === null ? null : <HomeProgressTray progress={data.progress} />}
      band={
        <div className={BAND}>
          <HomeTopRow greeting={data.greeting} today={data.today} />
          <HomeNextBlock slides={data.slides} />
        </div>
      }
      bodyClassName="gap-10 pt-6 md:pt-8"
    >
      <HomeStudying part="sec" decks={data.studying} tools={<HomeDeckTools part="sec/sh/cl" withCreate={data.studying.length > 0} className={HEAD_TOOLS} />} />
      {ticketed ? <HomeClasses part="sec-2" classes={data.classes ?? []} /> : null}
      {blocks.length === 0 ? null : (
        <BentoGrid columns="auto" part={pairs} className="gap-10">
          {blocks.map((block, index) => {
            const lone = index === blocks.length - 1 && blocks.length % 2 === 1
            return (
              <BentoGridItem key={block.key} data-block={block.key} spanFull={lone}>
                {block.draw(`${pairs}/${index === 0 ? 'blk' : `blk-${index + 1}`}`, lone)}
              </BentoGridItem>
            )
          })}
        </BentoGrid>
      )}
    </StagePageShell>
  )
}

type ContentBlock = { key: 'ebooks' | 'stories' | 'exams' | 'curated' | 'classes'; draw: (part: string, lone: boolean) => ReactNode }

function contentBlocks(data: HomeViewData): ContentBlock[] {
  const blocks: ContentBlock[] = []
  const readingEbooks = data.readingEbooks ?? []
  if (readingEbooks.length > 0) {
    blocks.push({
      key: 'ebooks',
      draw: (part) => <HomeReading part={part} head="sh" headingId="home-reading-ebooks" titleKey="home.reading.ebooksTitle" stories={[]} ebooks={readingEbooks} />,
    })
  }
  if (data.reading.length > 0) {
    blocks.push({
      key: 'stories',
      draw: (part) => <HomeReading part={part} head="sh" headingId="home-reading-stories" titleKey="home.reading.storiesTitle" stories={data.reading} ebooks={[]} />,
    })
  }
  const exam = data.exam
  if (exam !== null) blocks.push({ key: 'exams', draw: (part, lone) => <HomeExams part={part} head="sh" rows={exam} strip={lone} /> })
  if (data.curated.status !== 'ready' || data.curated.decks.length > 0) {
    blocks.push({ key: 'curated', draw: (part, lone) => <HomeCurated part={part} head="sh" curated={data.curated} onNear={data.onCuratedNear} strip={lone} /> })
  }
  if (data.classes !== null && data.classes.length === 0) blocks.push({ key: 'classes', draw: (part) => <HomeClasses part={part} classes={[]} /> })
  return blocks
}

function HomeSkeleton() {
  const t = useT()
  return (
    <StagePageShell
      surface="stage"
      launchState="loading"
      ariaBusy
      bandPart={undefined}
      trayOffset="compact"
      tray={
        <div className="overflow-hidden rounded-3xl md:rounded-4xl">
          <Skeleton className="h-20 md:h-24" />
        </div>
      }
      band={
        <div className={cn(BAND, 'gap-5')}>
          <Skeleton className="h-10 w-48 md:w-60" />
          <Skeleton className="h-9 w-3/4 md:h-12" />
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-12 w-40" />
        </div>
      }
      bodyClassName="gap-6 pt-6 md:pt-8"
    >
      <p role="status" className="sr-only">
        {t('common.loading')}
      </p>
      <Skeleton className="h-28" />
      <Skeleton className="h-48" />
    </StagePageShell>
  )
}
