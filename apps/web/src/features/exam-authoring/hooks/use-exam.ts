import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useMemo } from 'react'

import { getExam, reviewDraft, reviewVersion, type ExamDetail, type ExamReview } from '../data/exam-builder-admin'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'

export type ExamState = { status: 'loading' } | { status: 'error' } | { status: 'notFound' } | { status: 'ready'; exam: ExamDetail }

export function useExam(id: string): { state: ExamState; reload: () => void } {
  const read = useCallback((client: SupabaseClient) => getExam(client, id), [id])
  const { state: raw, reload } = useServerRead(read, 'the exam')
  const state = useMemo<ExamState>(() => (raw.status !== 'ready' ? raw : raw.value === null ? { status: 'notFound' } : { status: 'ready', exam: raw.value }), [raw])
  return { state, reload }
}

export type ExamReviewState = { status: 'loading' } | { status: 'error' } | { status: 'notFound' } | { status: 'ready'; review: ExamReview }

export function useExamReview(examId: string, versionId: string | null): { state: ExamReviewState; reload: () => void } {
  const read = useCallback((client: SupabaseClient) => (versionId === null ? reviewDraft(client, examId) : reviewVersion(client, versionId)), [examId, versionId])
  const { state: raw, reload } = useServerRead(read, 'the exam review')
  const state = useMemo<ExamReviewState>(() => (raw.status !== 'ready' ? raw : raw.value === null ? { status: 'notFound' } : { status: 'ready', review: raw.value }), [raw])
  return { state, reload }
}
