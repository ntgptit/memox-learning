import type { MessageId } from '@/l10n/messages'
import { useIntl } from 'react-intl'

import { useT } from '@/shared/hooks/use-t'

import { attemptProgress } from '../domain/attempt-progress'
import { clockParts } from '../domain/exam-clock'
import type { AttemptMode, ExamFeatures, ExamSection, Skill } from '../domain/exam-model'

export type Translate = (id: MessageId, values?: Record<string, string | number>) => string

export const SKILL_LABEL: Readonly<Record<Skill, MessageId>> = { listening: 'exam.skill.listening', reading: 'exam.skill.reading' }

export const minutesOf = (seconds: number) => Math.ceil(seconds / 60)

export function sizeLine(t: Translate, sections: readonly ExamSection[], questionCount?: number): string {
  const questions = questionCount ?? sections.reduce((sum, section) => sum + section.questionCount, 0)
  const seconds = sections.reduce((sum, section) => sum + section.durationSeconds, 0)
  return t('exam.row.size', { questions, minutes: minutesOf(seconds) })
}

export function featuresLine(t: Translate, features: ExamFeatures): string {
  const names: string[] = []
  if (features.explanations) names.push(t('exam.feature.explanations'))
  if (features.transcripts) names.push(t('exam.feature.transcripts'))
  if (features.vocabularyDeckId !== null) names.push(t('exam.feature.vocabulary'))
  return names.join(', ')
}

export function scopeLine(t: Translate, mode: AttemptMode, skill: Skill | null): string {
  if (skill === null) return t(mode === 'mock' ? 'exam.scopeLine.mockFull' : 'exam.scopeLine.practiceFull')
  return t(mode === 'mock' ? 'exam.scopeLine.mockPart' : 'exam.scopeLine.practicePart', { skill: t(SKILL_LABEL[skill]) })
}

export function scopeName(t: Translate, scope: Skill | 'full'): string {
  return scope === 'full' ? t('exam.scope.full') : t(SKILL_LABEL[scope])
}

export interface OpenAttemptItem {
  attemptId: string
  title: string
  mode: AttemptMode
  skill: Skill | null
  answered: number
  total: number
  minutesLeft: number | null
}

export function openAttemptLines(t: Translate, item: OpenAttemptItem): { progress: string; percent: number; time: string } {
  const { answered, total, percent } = attemptProgress(item.answered, item.total)
  return {
    progress: t('exam.open.progress', { scope: scopeLine(t, item.mode, item.skill), answered, total }),
    percent,
    time: item.minutesLeft === null ? t('exam.open.noLimit') : t('exam.open.left', { minutes: item.minutesLeft }),
  }
}

export function durationText(t: Translate, ms: number): string {
  const { hours, minutes, seconds } = clockParts(Math.round(ms / 1000) * 1000)
  if (hours > 0) return t('exam.duration.hours', { hours, minutes })
  if (minutes > 0) return t('exam.duration.minutes', { minutes, seconds })
  return t('exam.duration.seconds', { seconds })
}

export function skillsLine(t: Translate, skills: readonly Skill[]): string {
  return skills.map((skill) => t(SKILL_LABEL[skill])).join(' · ')
}

export function useExamText() {
  const t = useT()
  const { locale } = useIntl()
  return {
    t,
    locale,
    skillsLine: (skills: readonly Skill[]) => skillsLine(t, skills),
    sizeLine: (sections: readonly ExamSection[], questionCount?: number) => sizeLine(t, sections, questionCount),
    featuresLine: (features: ExamFeatures) => featuresLine(t, features),
    scopeLine: (mode: AttemptMode, skill: Skill | null) => scopeLine(t, mode, skill),
    scopeName: (scope: Skill | 'full') => scopeName(t, scope),
  }
}
