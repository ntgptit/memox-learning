import type { ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'

import { HomeCurated, HomeExams } from './home-explore-blocks'
import { HomeClasses, HomeDeckTools, HomeStudying } from './home-learning-blocks'
import { HomeNextBlock } from './home-next'
import { HomeProgressTray } from './home-progress-tray'
import { HomeReading } from './home-reading'
import { HomeTopRow } from './home-top-row'
import type { HomeViewData, HomeViewProps } from './home-view-types'

const COLUMN = 'mx-auto w-full max-w-312 md:px-6'
const WRAP = cn(COLUMN, 'px-4')
const STAGE = 'dark scheme-stage overflow-x-clip bg-stage rounded-b-4xl text-foreground shadow-paper-lift md:rounded-4xl'
const BAND = 'flex flex-col gap-3 px-4 pt-5 pb-10 large-type:max-xl:pt-3 md:gap-3 md:px-10 md:pt-6 md:pb-20'
const TRAY = 'relative mx-4 -mt-6 md:mx-10 md:-mt-14'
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
    <div data-launch-state={data.status} className="relative isolate flex flex-col bg-surface-tint">
      <HomeMist />
      <HomeStage part="band" tray={data.progress === null ? null : <HomeProgressTray progress={data.progress} />}>
        <div className={BAND}>
          <HomeTopRow greeting={data.greeting} today={data.today} />
          <HomeNextBlock slides={data.slides} />
        </div>
      </HomeStage>
      <div className={cn(WRAP, 'relative flex flex-col gap-14 pt-10 pb-16 md:gap-16 md:pt-14')}>
        <HomeStudying part="sec" decks={data.studying} tools={<HomeDeckTools part="sec/sh/cl" withCreate={data.studying.length > 0} className={HEAD_TOOLS} />} />
        {ticketed ? <HomeClasses part="sec-2" classes={data.classes ?? []} /> : null}
        {blocks.length === 0 ? null : (
          <div data-part={pairs} className="grid gap-14 md:gap-16 lg:grid-cols-2 lg:gap-x-16">
            {blocks.map((block, index) => {
              const lone = index === blocks.length - 1 && blocks.length % 2 === 1
              return (
                <div key={block.key} data-block={block.key} className={cn('flex min-w-0 flex-col', lone && 'lg:col-span-2')}>
                  {block.draw(`${pairs}/${index === 0 ? 'blk' : `blk-${index + 1}`}`, lone)}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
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

function HomeMist() {
  return <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-24 h-200 bg-linear-to-b from-muted/60 via-surface-tint/60 to-transparent" />
}

function HomeStage({ part, tray = null, children }: { part?: string; tray?: ReactNode; children: ReactNode }) {
  return (
    <div className={cn(COLUMN, 'relative md:pt-4')}>
      <div data-part={part} className={STAGE}>
        {children}
      </div>
      {tray === null ? null : <div className={TRAY}>{tray}</div>}
    </div>
  )
}

function HomeSkeleton() {
  const t = useT()
  return (
    <div data-launch-state="loading" className="relative isolate flex flex-col bg-surface-tint" aria-busy="true">
      <p role="status" className="sr-only">
        {t('common.loading')}
      </p>
      <HomeMist />
      <HomeStage tray={<div className="overflow-hidden rounded-3xl md:rounded-4xl"><Skeleton className="h-22 md:h-28" /></div>}>
        <div className={cn(BAND, 'gap-6')}>
          <Skeleton className="h-11 w-60" />
          <Skeleton className="h-10 w-3/4 md:h-14" />
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-12 w-40" />
        </div>
      </HomeStage>
      <div className={cn(WRAP, 'relative flex flex-col gap-6 pt-10 md:pt-14')}>
        <Skeleton className="h-28" />
        <Skeleton className="h-48" />
      </div>
    </div>
  )
}
