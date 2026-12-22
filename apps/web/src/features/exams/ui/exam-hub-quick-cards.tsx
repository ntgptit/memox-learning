import { ChevronRightIcon, CompassIcon, FlameIcon, HeadphonesIcon, LayersIcon, PenLineIcon, TrophyIcon, ZapIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { AppLink, BentoGrid, BentoGridItem, SectionSurface, sectionSurfaceClassName } from '@/shared/ui'

import type { MyRemediation } from '../data/exam-class-heatmap'
import { MICRO_SPRINT_SECONDS } from '../domain/micro-sprint'

import { ExamGroupHeading } from './exam-blocks'

const QUICK_CARD = sectionSurfaceClassName({
  radius: 'lg',
  className:
    'group flex h-full items-start gap-4 p-4 transition duration-200 ease-out hover:shadow-card-hover motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none md:p-5',
})

const QUICK_CHEVRON = 'mt-3 size-5 shrink-0 text-link motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5'

export interface ExamHubQuickCardsProps {
  mistakeSummary?: { dueCount: number; total: number }
  remediations?: readonly MyRemediation[]
}

export function ExamHubQuickCards({ mistakeSummary, remediations = [] }: ExamHubQuickCardsProps) {
  const intl = useIntl()
  const t = useT()
  const dueCount = mistakeSummary?.dueCount ?? 0
  const mistakeTotal = mistakeSummary?.total ?? 0
  const mistakesBody =
    dueCount > 0
      ? t('exam.hub.quickMistakesDue', { count: dueCount })
      : mistakeTotal > 0
        ? t('exam.hub.quickMistakesClear', { total: mistakeTotal })
        : t('exam.hub.quickMistakesEmpty')

  return (
    <>
      <BentoGrid columns={3}>
        <BentoGridItem>
          <AppLink to="/exams/sprint" data-slot="section-surface" data-surface="raised" className={QUICK_CARD}>
            <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-pillar-exam text-pillar-exam-foreground">
              <ZapIcon className="size-5" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="type-item text-foreground">{t('exam.hub.quickSprintTitle')}</span>
              <span className="type-meta text-muted-foreground">{glueLastWord(t('exam.hub.quickSprintBody', { minutes: MICRO_SPRINT_SECONDS / 60 }))}</span>
            </span>
            <ChevronRightIcon aria-hidden="true" className={QUICK_CHEVRON} />
          </AppLink>
        </BentoGridItem>
        <BentoGridItem>
          <AppLink to="/exams/mistakes" data-slot="section-surface" data-surface="raised" className={QUICK_CARD}>
            <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-pillar-vocab text-pillar-vocab-foreground">
              <LayersIcon className="size-5" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="type-item text-foreground">{t('exam.hub.quickMistakesTitle')}</span>
                {dueCount > 0 ? <Badge variant="accent">{dueCount}</Badge> : null}
              </span>
              <span className="type-meta text-muted-foreground">{glueLastWord(mistakesBody)}</span>
            </span>
            <ChevronRightIcon aria-hidden="true" className={QUICK_CHEVRON} />
          </AppLink>
        </BentoGridItem>
        <BentoGridItem>
          <AppLink to="/exams/arena" data-slot="section-surface" data-surface="raised" className={QUICK_CARD}>
            <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-pillar-award text-pillar-award-foreground">
              <TrophyIcon className="size-5" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="type-item text-foreground">{t('exam.hub.quickArenaTitle')}</span>
              <span className="type-meta text-muted-foreground">{glueLastWord(t('exam.hub.quickArenaBody'))}</span>
            </span>
            <ChevronRightIcon aria-hidden="true" className={QUICK_CHEVRON} />
          </AppLink>
        </BentoGridItem>
        <BentoGridItem>
          <AppLink to="/exams/placement" data-slot="section-surface" data-surface="raised" className={QUICK_CARD}>
            <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-pillar-progress text-pillar-progress-foreground">
              <CompassIcon className="size-5" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="type-item text-foreground">{t('exam.hub.quickPlacementTitle')}</span>
              <span className="type-meta text-muted-foreground">{glueLastWord(t('exam.hub.quickPlacementBody'))}</span>
            </span>
            <ChevronRightIcon aria-hidden="true" className={QUICK_CHEVRON} />
          </AppLink>
        </BentoGridItem>
        <BentoGridItem>
          <AppLink to="/exams/writing" data-slot="section-surface" data-surface="raised" className={QUICK_CARD}>
            <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-pillar-story text-pillar-story-foreground">
              <PenLineIcon className="size-5" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="type-item text-foreground">{t('exam.hub.quickWritingTitle')}</span>
              <span className="type-meta text-muted-foreground">{glueLastWord(t('exam.hub.quickWritingBody'))}</span>
            </span>
            <ChevronRightIcon aria-hidden="true" className={QUICK_CHEVRON} />
          </AppLink>
        </BentoGridItem>
        <BentoGridItem>
          <AppLink to="/exams/listening" data-slot="section-surface" data-surface="raised" className={QUICK_CARD}>
            <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-pillar-class text-pillar-class-foreground">
              <HeadphonesIcon className="size-5" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="type-item text-foreground">{t('exam.hub.quickListeningTitle')}</span>
              <span className="type-meta text-muted-foreground">{glueLastWord(t('exam.hub.quickListeningBody'))}</span>
            </span>
            <ChevronRightIcon aria-hidden="true" className={QUICK_CHEVRON} />
          </AppLink>
        </BentoGridItem>
      </BentoGrid>
      {remediations.length === 0 ? null : (
        <SectionSurface as="section" aria-labelledby="exam-hub-remediations" className="flex flex-col gap-3 p-5 md:p-6">
          <ExamGroupHeading id="exam-hub-remediations" title={t('exam.hub.remediationsTitle')} hint={t('exam.hub.remediationsHint')} />
          <BentoGrid as="ul" columns={2}>
            {remediations.map((item) => (
              <BentoGridItem as="li" key={item.id}>
                <AppLink
                  to="/exams/sprint"
                  search={{
                    versionId: item.versionId,
                    refs: item.questionRefs.join(','),
                    examId: item.examId,
                    title: item.title,
                  }}
                  className="group flex h-full items-center gap-3 rounded-2xl border border-border bg-surface-tint px-4 py-3 transition hover:border-primary"
                >
                  <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-pillar-class text-pillar-class-foreground">
                    <FlameIcon className="size-4" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate type-item text-foreground">{item.title}</span>
                    <span className="type-meta text-muted-foreground">
                      {item.className} · {t('exam.hub.remediationQuestions', { count: item.questionRefs.length })}
                      {item.dueAt === null ? '' : ` · ${t('exam.hub.remediationDue', { date: intl.formatDate(new Date(item.dueAt), { dateStyle: 'medium' }) })}`}
                    </span>
                  </span>
                  <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-link" />
                </AppLink>
              </BentoGridItem>
            ))}
          </BentoGrid>
        </SectionSurface>
      )}
    </>
  )
}
