import { ArrowRightIcon, GraduationCapIcon } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'

import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { SectionSurface } from '@/shared/ui'

import type { WritingAiRubric } from '../data/exam-writing'
import { WRITING_CRITERIA, type WritingCriterion, type WritingIssueCode, type WritingRubricResult } from '../domain/writing-rubric'

const DEFAULT_TEACHER_MAX_SCORE = 50

const CRITERION_LABEL: Record<
  WritingCriterion,
  | 'exam.writing.criterion.taskFulfillment'
  | 'exam.writing.criterion.coherence'
  | 'exam.writing.criterion.vocabularyGrammar'
  | 'exam.writing.criterion.mechanics'
> = {
  taskFulfillment: 'exam.writing.criterion.taskFulfillment',
  coherence: 'exam.writing.criterion.coherence',
  vocabularyGrammar: 'exam.writing.criterion.vocabularyGrammar',
  mechanics: 'exam.writing.criterion.mechanics',
}

const ISSUE_LABEL: Record<
  WritingIssueCode,
  | 'exam.writing.issue.empty'
  | 'exam.writing.issue.too_short'
  | 'exam.writing.issue.too_long'
  | 'exam.writing.issue.few_paragraphs'
  | 'exam.writing.issue.few_connectors'
  | 'exam.writing.issue.spoken_ending'
  | 'exam.writing.issue.mixed_endings'
  | 'exam.writing.issue.repetitive_vocabulary'
  | 'exam.writing.issue.double_space'
  | 'exam.writing.issue.space_before_punctuation'
  | 'exam.writing.issue.missing_final_punctuation'
> = {
  empty: 'exam.writing.issue.empty',
  too_short: 'exam.writing.issue.too_short',
  too_long: 'exam.writing.issue.too_long',
  few_paragraphs: 'exam.writing.issue.few_paragraphs',
  few_connectors: 'exam.writing.issue.few_connectors',
  spoken_ending: 'exam.writing.issue.spoken_ending',
  mixed_endings: 'exam.writing.issue.mixed_endings',
  repetitive_vocabulary: 'exam.writing.issue.repetitive_vocabulary',
  double_space: 'exam.writing.issue.double_space',
  space_before_punctuation: 'exam.writing.issue.space_before_punctuation',
  missing_final_punctuation: 'exam.writing.issue.missing_final_punctuation',
}

export interface WritingCorrection {
  original: string
  revised: string
  reason: string
}

export interface ExamWritingRubricCardProps {
  localRubric: WritingRubricResult | null
  aiRubric: WritingAiRubric | null
  corrections?: readonly WritingCorrection[]
  body: string
  sampleBand5: string
  sampleBand6: string
  teacherScore: number | null
  teacherMaxScore?: number
  teacherFeedback: string | null
  className?: string
}

export function ExamWritingRubricCard({
  localRubric,
  aiRubric,
  corrections = [],
  body,
  sampleBand5,
  sampleBand6,
  teacherScore,
  teacherMaxScore = DEFAULT_TEACHER_MAX_SCORE,
  teacherFeedback,
  className,
}: ExamWritingRubricCardProps) {
  const t = useT()
  const reduced = useReducedMotion()
  const active = aiRubric ?? localRubric

  return (
    <div className={cn('flex min-w-0 flex-col gap-6', className)}>
      {teacherScore !== null ? (
        <SectionSurface
          as="section"
          aria-labelledby="writing-teacher-feedback"
          className="flex min-w-0 flex-col gap-3 p-5 md:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-xl bg-pillar-class text-pillar-class-foreground">
                <GraduationCapIcon className="size-5" />
              </span>
              <h2 id="writing-teacher-feedback" className="type-heading text-foreground">
                {t('exam.writing.teacherTitle')}
              </h2>
            </div>
            <Badge variant="success" className="tabular-nums">
              {t('exam.writing.teacherScore', { score: teacherScore, max: teacherMaxScore })}
            </Badge>
          </div>
          {teacherFeedback !== null && teacherFeedback.trim() !== '' ? (
            <p className="whitespace-pre-wrap type-body text-foreground">{teacherFeedback}</p>
          ) : null}
        </SectionSurface>
      ) : null}

      {active === null ? null : (
        <SectionSurface
          as="section"
          aria-labelledby="writing-rubric-heading"
          className="flex min-w-0 flex-col gap-5 p-5 md:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="writing-rubric-heading" className="type-heading text-foreground">
                {t('exam.writing.rubricTitle')}
              </h2>
              <Badge variant={aiRubric !== null ? 'accent' : 'secondary'}>
                {t(aiRubric !== null ? 'exam.writing.rubricAiBadge' : 'exam.writing.rubricLocalBadge')}
              </Badge>
            </div>
            <span className="type-title text-link tabular-nums">
              {t('exam.overview.percent', { value: active.overallPercent })}
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {WRITING_CRITERIA.map((criterion, index) => {
              const score = Math.max(0, Math.min(100, active.criteria[criterion]))
              return (
                <div key={criterion} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="type-label text-foreground">{t(CRITERION_LABEL[criterion])}</span>
                    <span className="type-meta text-muted-foreground tabular-nums">
                      {t('exam.overview.percent', { value: score })}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-rail">
                    <motion.div
                      initial={reduced ? { scaleX: score / 100 } : { scaleX: 0 }}
                      animate={{ scaleX: score / 100 }}
                      transition={{ duration: reduced ? 0 : 0.35, delay: reduced ? 0 : index * 0.05, ease: 'easeOut' }}
                      className="h-full w-full origin-left rounded-full bg-rail-fill"
                    />
                  </div>
                </div>
              )
            })}
          </div>

          {corrections.length > 0 ? (
            <div className="flex flex-col gap-3 border-t border-border pt-4">
              <ul className="flex flex-col gap-2.5">
                {corrections.map((item, idx) => (
                  <li key={idx} className="flex flex-col gap-1 rounded-2xl border border-border bg-surface-tint px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span lang="ko" className="line-through type-body text-destructive">
                        {item.original}
                      </span>
                      <ArrowRightIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                      <span lang="ko" className="type-item text-success">
                        {item.revised}
                      </span>
                    </div>
                    <p className="type-meta text-muted-foreground">{item.reason}</p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {aiRubric !== null && aiRubric.comments.length > 0 ? (
            <div className="flex flex-col gap-2 border-t border-border pt-4">
              <h3 className="type-label text-foreground">{t('exam.writing.aiCommentsTitle')}</h3>
              <ul className="flex list-disc flex-col gap-1.5 pl-5 type-body text-foreground">
                {aiRubric.comments.map((comment, idx) => (
                  <li key={idx}>{comment}</li>
                ))}
              </ul>
            </div>
          ) : localRubric !== null && localRubric.issues.length > 0 ? (
            <div className="flex flex-col gap-2 border-t border-border pt-4">
              <h3 className="type-label text-foreground">{t('exam.writing.issuesTitle')}</h3>
              <ul className="flex list-disc flex-col gap-1.5 pl-5 type-meta text-muted-foreground">
                {localRubric.issues.map((code) => (
                  <li key={code}>{t(ISSUE_LABEL[code])}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </SectionSurface>
      )}

      <SectionSurface
        as="section"
        aria-labelledby="writing-compare-heading"
        className="flex min-w-0 flex-col gap-4 p-5 md:p-6"
      >
        <h2 id="writing-compare-heading" className="type-heading text-foreground">
          {t('exam.writing.compareTitle')}
        </h2>
        <Tabs defaultValue="mine">
          <div className="-my-1 max-w-full scrollbar-none overflow-x-auto py-1">
            <TabsList>
              <TabsTrigger value="mine">{t('exam.writing.compareMine')}</TabsTrigger>
              <TabsTrigger value="band5">{t('exam.writing.compareBand5')}</TabsTrigger>
              <TabsTrigger value="band6">{t('exam.writing.compareBand6')}</TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="mine" className="pt-3">
            <p lang="ko" className="break-keep whitespace-pre-wrap type-body text-foreground">
              {body.trim() === '' ? t('exam.writing.issue.empty') : body}
            </p>
          </TabsContent>
          <TabsContent value="band5" className="pt-3">
            <p lang="ko" className="break-keep whitespace-pre-wrap type-body text-foreground">
              {sampleBand5.trim() === '' ? t('exam.writing.sampleEmpty') : sampleBand5}
            </p>
          </TabsContent>
          <TabsContent value="band6" className="pt-3">
            <p lang="ko" className="break-keep whitespace-pre-wrap type-body text-foreground">
              {sampleBand6.trim() === '' ? t('exam.writing.sampleEmpty') : sampleBand6}
            </p>
          </TabsContent>
        </Tabs>
      </SectionSurface>
    </div>
  )
}
