import { useServerRead, type ServerRead } from '@/infrastructure/supabase/use-server-read'

import { listFramesManage } from '../data/exam-frames-admin'
import type { ExamFrame } from '../domain/exam-frame'

export function useExamFrames(): { state: ServerRead<readonly ExamFrame[]>; reload: () => void } {
  return useServerRead(listFramesManage, 'the exam frames')
}
