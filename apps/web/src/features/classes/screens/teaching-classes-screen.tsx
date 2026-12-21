import { useMemo, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import { createClassWithIllustration, listTeachingClasses, type TeachingClass } from '../data/class-rpc'
import { classMark } from '../domain/class-mark'
import { groupJoinCode } from '../domain/class-format'
import { TeachingClassesView, type TeachingClassRow } from '../ui/teaching-classes-view'

import { ClassNameSheet } from './class-name-sheet'

const rowOf = (item: TeachingClass): TeachingClassRow => ({
  id: item.id,
  name: item.name,
  mark: classMark(item.name),
  studentCount: item.studentCount,
  code: item.joinCodeEnabled ? groupJoinCode(item.joinCode) : null,
})

export function TeachingClassesScreen({ onCreated }: { onCreated: (classId: string) => void }) {
  const t = useT()
  const toast = useToast()
  const online = useOnlineStatus()
  const { state, reload } = useServerRead(listTeachingClasses, 'the teaching classes')
  const [creating, setCreating] = useState(false)
  const { classes, archived } = useMemo(() => {
    const all = state.status === 'ready' ? state.value : []
    return { classes: all.filter((item) => item.archivedAt === null).map(rowOf), archived: all.filter((item) => item.archivedAt !== null).map(rowOf) }
  }, [state])

  const create = async (name: string, illustrationKey: number | null) => {
    const client = getSupabaseClient()
    if (client === null) throw new Error('no client')
    const { created, illustrationSaved } = await createClassWithIllustration(client, name, illustrationKey)
    toast.add({ title: t('class.create.done'), type: 'success' })
    if (!illustrationSaved) toast.add({ title: t('common.illustrationPicker.notSaved'), type: 'info' })
    onCreated(created.id)
  }

  return (
    <TeachingClassesView
      status={state.status === 'error' ? (online ? 'error' : 'offline') : state.status}
      onRetry={reload}
      classes={classes}
      archived={archived}
      onCreate={() => setCreating(true)}
      dialog={<ClassNameSheet open={creating} onOpenChange={setCreating} mode="create" initialName="" initialIllustrationKey={null} onSave={create} />}
    />
  )
}
