import { useServerRead, type ServerRead } from '@/infrastructure/supabase/use-server-read'

import { listExamCatalogue } from '../data/exam-catalogue-admin'
import type { ExamCatalogue } from '../domain/exam-catalogue'

export function useExamCatalogue(): { state: ServerRead<ExamCatalogue>; reload: () => void } {
  return useServerRead(listExamCatalogue, 'the exam catalogue')
}
