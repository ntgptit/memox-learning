import { useEffect, useState } from 'react'

import { listMyAssignments, type MyAssignment } from '@/features/classes'
import { getSupabaseClient } from '@/infrastructure/supabase/client'

export type MyAssignmentRead = { status: 'none' } | { status: 'loading' } | { status: 'missing' } | { status: 'ready'; assignment: MyAssignment }

export function useMyAssignment(assignmentId: string | null): MyAssignmentRead {
  const [read, setRead] = useState<{ id: string; value: MyAssignmentRead } | null>(null)

  useEffect(() => {
    const client = getSupabaseClient()
    if (assignmentId === null || client === null) return
    let live = true
    listMyAssignments(client).then(
      (all) => {
        const found = all.find((assignment) => assignment.id === assignmentId)
        if (live) setRead({ id: assignmentId, value: found === undefined ? { status: 'missing' } : { status: 'ready', assignment: found } })
      },
      () => live && setRead({ id: assignmentId, value: { status: 'missing' } }),
    )
    return () => {
      live = false
    }
  }, [assignmentId])

  if (assignmentId === null) return { status: 'none' }
  return read?.id === assignmentId ? read.value : { status: 'loading' }
}
