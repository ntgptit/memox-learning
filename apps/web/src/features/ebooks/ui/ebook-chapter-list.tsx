import { CheckIcon, ChevronRightIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

import { isChapterFinished } from '../domain/ebook-exercise-progress'
import type { EbookChapterSummary } from '../domain/ebook-models'

export function EbookChapterList({
  ebookId,
  chapters,
  activeChapterId,
}: {
  ebookId: string
  chapters: readonly EbookChapterSummary[]
  activeChapterId: string | null
}) {
  const t = useT()

  return (
    <ol data-part="rows" aria-label={t('ebooks.detail.tocTitle')} className="flex flex-col divide-y divide-border">
      {chapters.map((chapter, index) => {
        const part = `rows/row${index === 0 ? '' : `-${index + 1}`}`
        const percent = clampPercent(chapter.completionPct)
        const exerciseTotal = chapter.exerciseTotal ?? 0
        const exerciseChecked = Math.min(exerciseTotal, chapter.exerciseChecked ?? 0)
        const isDone = isChapterFinished(chapter)
        const readingDone = percent >= 100
        const exercisesDone = exerciseTotal > 0 && exerciseChecked >= exerciseTotal
        const showProgress = percent > 0 || exerciseChecked > 0
        const isActive = activeChapterId !== null && chapter.id === activeChapterId

        return (
          <li key={chapter.id} data-part={part} className="py-1 first:pt-2 last:pb-0">
            <AppLink
              to="/ebooks/$ebookId/chapters/$chapterId"
              params={{ ebookId, chapterId: chapter.id }}
              className={cn(
                'flex min-h-20 items-center gap-3 rounded-2xl px-3 py-3 motion-safe:transition-colors motion-safe:duration-150 md:gap-4 md:px-4',
                isActive ? 'bg-surface-tint hover:bg-accent/40' : 'hover:bg-accent/50',
              )}
            >
              <span
                data-part={`${part}/rlead/lic`}
                aria-hidden="true"
                className={cn(
                  'grid size-11 shrink-0 place-items-center rounded-xl type-item tabular-nums',
                  isDone
                    ? 'bg-success-muted text-success'
                    : isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'border border-border/70 bg-chip text-foreground',
                )}
              >
                {isDone ? <CheckIcon className="size-5" /> : chapter.chapterNumber}
              </span>

              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span data-part={`${part}/rb/tt`} data-free-name="" lang={chapter.titleLang ?? 'ko'} className="break-keep type-item text-foreground">
                  {chapter.title}
                </span>
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 type-meta text-muted-foreground">
                  <span>
                    {glueLastWord(
                      `${t('ebooks.detail.chapterNumber', { number: chapter.chapterNumber })}${
                        chapter.pageLabelRange ? `\u00A0· ${t('ebooks.detail.pagesRange', { range: chapter.pageLabelRange })}` : ''
                      }`,
                    )}
                  </span>
                  {isActive && !isDone ? (
                    <Badge variant="accent">{t('ebooks.detail.chapterActive')}</Badge>
                  ) : null}
                </span>
                {showProgress ? (
                  <span className="flex flex-wrap items-center gap-1.5 pt-0.5 tabular-nums">
                    {isDone ? (
                      <>
                        <Badge data-part={`${part}/end/chip`} variant="success">
                          <CheckIcon data-icon="inline-start" aria-hidden="true" />
                          {t('ebooks.detail.chapterDone')}
                        </Badge>
                        {exerciseTotal > 0 ? (
                          <span className="type-meta text-muted-foreground">
                            {t('ebooks.detail.chapterExercises', { checked: exerciseChecked, total: exerciseTotal })}
                          </span>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <Badge data-part={`${part}/end/chip`} variant={readingDone ? 'success' : 'secondary'}>
                          {t('ebooks.detail.chapterPercent', { percent })}
                        </Badge>
                        {exerciseTotal > 0 ? (
                          <Badge variant={exercisesDone ? 'success' : 'secondary'}>
                            {t('ebooks.detail.chapterExercises', { checked: exerciseChecked, total: exerciseTotal })}
                          </Badge>
                        ) : null}
                      </>
                    )}
                  </span>
                ) : null}
              </span>

              <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-link" />
            </AppLink>
          </li>
        )
      })}
    </ol>
  )
}
