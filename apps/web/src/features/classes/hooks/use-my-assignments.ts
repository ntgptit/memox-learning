import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback } from 'react'

import { useServerRead } from '@/infrastructure/supabase/use-server-read'

import { listClassAssignments, listMyAssignments } from '../data/assignment-rpc'

export function useMyAssignments() {
  return useServerRead(listMyAssignments, 'the learner assignments')
}

export function useClassAssignments(classId: string) {
  const read = useCallback((client: SupabaseClient) => listClassAssignments(client, classId), [classId])
  return useServerRead(read, 'the class assignments')
}
