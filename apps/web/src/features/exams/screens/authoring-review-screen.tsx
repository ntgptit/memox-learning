import { useMemo, useState } from 'react'

import { useExam, useExamReview } from '@/features/exam-authoring'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'

import { questionSteps } from '../domain/exam-model'
import type { ExamLink } from '../hooks/use-exam-routes'
import { useMediaUrls } from '../hooks/use-media-urls'
import { AuthoringReviewView } from '../ui/authoring-review-view'
import { useCheckLines } from '../ui/use-check-lines'

import { examGroupsOf, startIndexOf } from './authoring-review-model'

export interface AuthoringReviewScreenProps {
  examId: string
  versionId: string | null
  onVersionChange: (versionId: string | null) => void
  back: ExamLink
  startAt?: number
  adminSite?: boolean
}

export function AuthoringReviewScreen({ examId, versionId, onVersionChange, back, startAt, adminSite = false }: AuthoringReviewScreenProps) {
  const t = useT()
  const online = useOnlineStatus()
  const { state: exam, reload: reloadExam } = useExam(examId)
  const { state: review, reload: reloadReview } = useExamReview(examId, versionId)
  const [index, setIndex] = useState<number | null>(null)
  const content = useMemo(() => (review.status === 'ready' ? examGroupsOf(review.review.groups) : { groups: [], answers: new Map() }), [review])
  const steps = useMemo(() => questionSteps(content.groups), [content])
  const mediaUrls = useMediaUrls(content.groups.length === 0 ? null : content.groups, { trial: true })
  const detail = exam.status === 'ready' ? exam.exam : null
  const start = startIndexOf(steps.map((one) => one.question.number), startAt)
  const at = Math.min(index ?? start, Math.max(0, steps.length - 1))
  const step = steps[at] ?? null
  const targets = detail?.check.items.map((item, index, items) => {
    const group = versionId === null ? content.groups.find((one) => one.ref === item.groupId) : undefined
    const first = group?.questions[0]?.number ?? items.slice(0, index).reduce((n, one) => n + one.questionCount, 1)
    const last = first + item.questionCount - 1
    const label = item.questionCount === 0 ? t('admin.exams.author.range.empty', { first })
      : item.questionCount === 1 ? t('admin.exams.author.range.one', { first })
        : t('admin.exams.author.range.many', { first, last })
    return { position: item.position, label }
  })
  const checks = useCheckLines(detail?.check.issues ?? [], targets, versionId === null ? step?.question.number : undefined)
  const answer = step === null ? undefined : content.answers.get(step.question.ref)
  const shown = review.status === 'ready' ? review.review.version : null
  const status = exam.status === 'loading' || review.status === 'loading' ? 'loading' : exam.status === 'notFound' || review.status === 'notFound' ? 'notFound' : exam.status === 'error' || review.status === 'error' ? 'error' : 'ready'
  const mediaExpected = content.groups.some((group) => group.media !== null || group.questions.some((question) => question.media !== null))

  return (
    <AuthoringReviewView
      status={status}
      online={online}
      onRetry={() => {
        reloadExam()
        reloadReview()
      }}
      title={detail?.title ?? ''}
      heading={adminSite ? t('admin.exams.review.title') : undefined}
      back={back}
      lead={t('exam.authoring.reviewLead', { title: detail?.title ?? '', questions: steps.length })}
      versions={[{ id: null, label: t('exam.authoring.draft') }, ...(detail?.versions ?? []).map((version) => ({ id: version.id, label: t('exam.authoring.version', { version: version.version }) }))]}
      version={versionId}
      onVersionChange={(next) => {
        setIndex(null)
        onVersionChange(next)
      }}
      versionBanner={shown === null ? null : t('exam.authoring.versionBanner', { version: shown.version })}
      step={step}
      right={answer?.right ?? null}
      explanation={answer?.explanation ?? ''}
      index={at}
      numbers={steps.map((one) => one.question.number)}
      total={steps.length}
      onMove={(delta) => setIndex(Math.min(steps.length - 1, Math.max(0, at + delta)))}
      mediaUrls={mediaUrls}
      mediaFailed={online === false && mediaExpected}
      checks={checks}
      ready={detail?.check.ready === true}
    />
  )
}
