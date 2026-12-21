import { useCallback, useMemo, useState } from 'react'

import { listManagedFrames, listManagedTemplates } from '../data/exam-templates'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'

export function useGroupTemplates() {
  const { state: frames, reload: reloadFrames } = useServerRead(listManagedFrames, 'the template frames')
  const [chosen, setChosen] = useState<string | null>(null)
  const list = useMemo(() => (frames.status === 'ready' ? frames.value : []), [frames])
  const frame = list.find((one) => one.blueprintId === chosen) ?? list[0]
  const blueprintId = frame?.blueprintId
  const read = useCallback((client: Parameters<typeof listManagedTemplates>[0]) => (blueprintId === undefined ? Promise.resolve([]) : listManagedTemplates(client, blueprintId)), [blueprintId])
  const { state: templates, reload: reloadTemplates } = useServerRead(read, 'the template groups', blueprintId !== undefined)
  const reload = frames.status === 'error' ? reloadFrames : reloadTemplates
  return { frames, list, frame, chooseFrame: setChosen, templates: frames.status === 'error' ? ({ status: 'error' } as const) : templates, reload }
}

export type GroupTemplatesState = ReturnType<typeof useGroupTemplates>
