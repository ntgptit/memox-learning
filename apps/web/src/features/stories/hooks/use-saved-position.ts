import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { readPositionBackup, writePositionBackup } from '../data/reading-position-backup'
import { mergePositions, START_POSITION, type ReadingPosition } from '../domain/reading-position'

export interface SavedPositionInput {
  userId: string
  storyId: string
  stored: ReadingPosition | null
  save: (position: ReadingPosition) => Promise<void>
}

export interface SavedPosition {
  position: ReadingPosition
  save: (position: ReadingPosition) => Promise<void>
}

export function useSavedPosition({ userId, storyId, stored, save }: SavedPositionInput): SavedPosition {
  const [kept, setKept] = useState(() => readPositionBackup(userId, storyId))
  const position = useMemo(() => (stored === null ? START_POSITION : kept === null ? stored : mergePositions(stored, kept)), [stored, kept])
  const keptIsNewer = stored !== null && kept !== null && position.readAt === kept.readAt && kept.readAt !== stored.readAt

  const settling = useRef(false)
  useEffect(() => {
    if (stored === null || kept === null || settling.current) return
    settling.current = true
    const done = () => {
      writePositionBackup(userId, storyId, null)
      setKept(null)
    }
    const write = keptIsNewer ? save(position) : Promise.resolve()
    void write.then(done, () => {
      settling.current = false
    })
  }, [stored, kept, keptIsNewer, position, save, userId, storyId])

  const keepThenSave = useCallback(
    async (next: ReadingPosition) => {
      writePositionBackup(userId, storyId, next)
      await save(next)
      if (readPositionBackup(userId, storyId)?.readAt === next.readAt) writePositionBackup(userId, storyId, null)
    },
    [save, userId, storyId],
  )

  return { position, save: keepThenSave }
}
