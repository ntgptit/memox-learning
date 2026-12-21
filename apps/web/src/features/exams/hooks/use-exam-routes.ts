import type { LinkProps } from '@tanstack/react-router'
import { createContext, use } from 'react'

import type { ReviewFilter } from '../domain/result-summary'

export type ExamLink = Pick<LinkProps, 'to' | 'params' | 'search'>

export interface ExamRoutes {
  attempt: (attemptId: string) => ExamLink
  result: (attemptId: string) => ExamLink
  review: (attemptId: string, search?: { q?: number; filter?: ReviewFilter }) => ExamLink
  drill?: (attemptId: string) => ExamLink
  exam: (examId: string, after: 'attempt' | 'result') => ExamLink
  fallback: ExamLink
}

export const LEARNER_EXAM_ROUTES: ExamRoutes = {
  attempt: (attemptId) => ({ to: '/exams/attempts/$attemptId', params: { attemptId } }),
  result: (attemptId) => ({ to: '/exams/attempts/$attemptId/result', params: { attemptId } }),
  review: (attemptId, search = {}) => ({ to: '/exams/attempts/$attemptId/review', params: { attemptId }, search }),
  drill: (attemptId) => ({ to: '/exams/attempts/$attemptId/drill', params: { attemptId } }),
  exam: (examId, after) => ({ to: '/exams/$examId', params: { examId }, search: after === 'result' ? { tab: 'history' } : {} }),
  fallback: { to: '/exams' },
}

export type TrialSite = 'admin' | 'teach'

export function trialBuilderLink(examId: string, site: TrialSite): ExamLink {
  return site === 'admin' ? { to: '/admin/exams/$examId', params: { examId } } : { to: '/teach/exams/$examId', params: { examId } }
}

export function trialExamRoutes(examId: string, site: TrialSite = 'admin'): ExamRoutes {
  if (site === 'teach') {
    const trials: ExamLink = { to: '/teach/exams/$examId/trials', params: { examId } }
    return {
      attempt: (attemptId) => ({ to: '/teach/exams/$examId/trials/$attemptId', params: { examId, attemptId } }),
      result: (attemptId) => ({ to: '/teach/exams/$examId/trials/$attemptId/result', params: { examId, attemptId } }),
      review: (attemptId, search = {}) => ({ to: '/teach/exams/$examId/trials/$attemptId/review', params: { examId, attemptId }, search }),
      exam: () => trials,
      fallback: trials,
    }
  }
  const trials: ExamLink = { to: '/admin/exams/$examId/trials', params: { examId } }
  return {
    attempt: (attemptId) => ({ to: '/admin/exams/$examId/trials/$attemptId', params: { examId, attemptId } }),
    result: (attemptId) => ({ to: '/admin/exams/$examId/trials/$attemptId/result', params: { examId, attemptId } }),
    review: (attemptId, search = {}) => ({ to: '/admin/exams/$examId/trials/$attemptId/review', params: { examId, attemptId }, search }),
    exam: () => trials,
    fallback: trials,
  }
}

export const ExamRoutesContext = createContext<ExamRoutes>(LEARNER_EXAM_ROUTES)

export function useExamRoutes(): ExamRoutes {
  return use(ExamRoutesContext)
}
