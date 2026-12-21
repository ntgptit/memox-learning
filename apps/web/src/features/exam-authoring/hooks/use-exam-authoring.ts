import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useMemo } from 'react'

import { readAuthoring } from '../data/exam-authoring'
import { getExam, type ExamDetail } from '../data/exam-builder-admin'
import type { ExamAuthoring } from '../domain/exam-authoring'

import { useServerRead } from '@/infrastructure/supabase/use-server-read'

export type ExamAuthoringState = 'loading' | 'failed' | 'notFound' | { authoring: ExamAuthoring; detail: ExamDetail }

async function readBoth(client: SupabaseClient, examId: string): Promise<{ authoring: ExamAuthoring; detail: ExamDetail } | null> {
  const [authoring, detail] = await Promise.all([readAuthoring(client, examId), getExam(client, examId)])
  return authoring === null || detail === null ? null : { authoring, detail }
}

export function useExamAuthoring(examId: string): { state: ExamAuthoringState; reload: () => void } {
  const read = useCallback((client: SupabaseClient) => readBoth(client, examId), [examId])
  const { state: raw, reload } = useServerRead(read, 'the exam authoring')
  const state = useMemo<ExamAuthoringState>(() => (raw.status === 'loading' ? 'loading' : raw.status === 'error' ? 'failed' : raw.value === null ? 'notFound' : raw.value), [raw])
  return { state, reload }
}
