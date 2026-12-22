import { BookOpenIcon, ChevronRightIcon, LayersIcon, ZapIcon } from 'lucide-react'

import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { AppLink } from '@/shared/ui'

import type { StudyActivity, StudyPathTask } from '../domain/adaptive-placement'

export interface PlacementFormatOption {
  id: string
  name: string
  hasScale: boolean
}

const ALL_FORMATS = '__all__'

const ACTIVITY_LABEL: Record<
  StudyActivity,
  | 'exam.placement.activity.micro_sprint'
  | 'exam.placement.activity.mistake_review'
  | 'exam.placement.activity.srs_review'
  | 'exam.placement.activity.story'
  | 'exam.placement.activity.ebook'
  | 'exam.placement.activity.mock_exam'
> = {
  micro_sprint: 'exam.placement.activity.micro_sprint',
  mistake_review: 'exam.placement.activity.mistake_review',
  srs_review: 'exam.placement.activity.srs_review',
  story: 'exam.placement.activity.story',
  ebook: 'exam.placement.activity.ebook',
  mock_exam: 'exam.placement.activity.mock_exam',
}

export function StudyTaskLink({ task }: { task: StudyPathTask }) {
  const t = useT()
  const label = t(ACTIVITY_LABEL[task.activity])
  const minutes = t('exam.placement.minutes', { minutes: task.minutes })
  const content = (
    <>
      <span className="flex min-w-0 flex-1 items-center gap-2">
        {task.activity === 'micro_sprint' ? (
          <ZapIcon aria-hidden="true" className="size-4 shrink-0 text-link" />
        ) : task.activity === 'srs_review' || task.activity === 'mistake_review' ? (
          <LayersIcon aria-hidden="true" className="size-4 shrink-0 text-link" />
        ) : (
          <BookOpenIcon aria-hidden="true" className="size-4 shrink-0 text-link" />
        )}
        <span className="truncate type-label text-foreground">{label}</span>
      </span>
      <span className="shrink-0 type-meta text-muted-foreground tabular-nums">{minutes}</span>
      <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-link" />
    </>
  )
  const cls = 'flex min-h-11 items-center gap-3 py-2.5 transition duration-150 hover:text-link'
  if (task.activity === 'micro_sprint') return <AppLink to="/exams/sprint" search={task.skill === null ? {} : { skill: task.skill }} className={cls}>{content}</AppLink>
  if (task.activity === 'mistake_review') return <AppLink to="/exams/mistakes" className={cls}>{content}</AppLink>
  if (task.activity === 'srs_review') return <AppLink to="/decks" className={cls}>{content}</AppLink>
  if (task.activity === 'story') return <AppLink to="/stories" className={cls}>{content}</AppLink>
  if (task.activity === 'ebook') return <AppLink to="/ebooks" className={cls}>{content}</AppLink>
  return <AppLink to="/exams" className={cls}>{content}</AppLink>
}

export function PlacementFormatSelector({
  formats,
  selectedFormatId,
  hasScale,
  onSelect,
}: {
  formats: readonly PlacementFormatOption[]
  selectedFormatId: string | null
  hasScale: boolean
  onSelect: (formatId: string | null) => void
}) {
  const t = useT()
  if (formats.length === 0) return null
  return (
    <div className="flex w-full min-w-0 flex-col items-center gap-2">
      <div className="-my-1 w-full scrollbar-none overflow-x-auto py-1 sm:w-auto sm:max-w-full">
        <Tabs value={selectedFormatId ?? ALL_FORMATS} onValueChange={(value: string) => onSelect(value === ALL_FORMATS ? null : value)} className="w-full sm:min-w-88">
          <TabsList aria-label={t('exam.placement.formatLabel')} className="grid w-max min-w-full grid-flow-col auto-cols-fr">
            {formats.map((format) => (
              <TabsTrigger key={format.id} value={format.id}>
                {format.name}
              </TabsTrigger>
            ))}
            <TabsTrigger value={ALL_FORMATS}>{t('exam.placement.formatAll')}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      {!hasScale ? <p className="max-w-md text-pretty type-meta text-muted-foreground">{glueLastWord(t('exam.placement.abilityOnlyNote'))}</p> : null}
    </div>
  )
}
