import { useMemo, useState } from 'react'

import { useOnlineStatus } from '@/shared/hooks/use-online-status'

import type { JoinedClass } from '../data/class-rpc'
import { useMyAssignments } from '../hooks/use-my-assignments'
import { useMyClasses } from '../hooks/use-my-classes'
import { MyClassesView } from '../ui/my-classes-view'

import { JoinClassSheet } from './join-class-sheet'
import { myClassesModel } from './my-classes-model'

export interface MyClassesScreenProps {
  joinOpen: boolean
  onJoinOpenChange: (open: boolean) => void
  onJoined: (joined: JoinedClass) => void
}

export function MyClassesScreen({ joinOpen, onJoinOpenChange, onJoined }: MyClassesScreenProps) {
  const online = useOnlineStatus()
  const classes = useMyClasses()
  const assignments = useMyAssignments()
  const [now] = useState(() => new Date())
  const states = [classes.state, assignments.state]
  const failed = states.some((state) => state.status === 'error')
  const status = failed ? (online ? 'error' : 'offline') : classes.state.status === 'ready' && assignments.state.status === 'ready' ? 'ready' : 'loading'
  const model = useMemo(
    () => (classes.state.status === 'ready' && assignments.state.status === 'ready' ? myClassesModel(classes.state.value, assignments.state.value, now) : { rows: [], tickets: [] }),
    [classes.state, assignments.state, now],
  )
  const retry = () => {
    classes.reload()
    assignments.reload()
  }
  return (
    <MyClassesView
      status={status}
      rows={model.rows}
      tickets={model.tickets}
      onRetry={retry}
      onJoin={() => onJoinOpenChange(true)}
      dialog={
        <JoinClassSheet
          open={joinOpen}
          onOpenChange={onJoinOpenChange}
          onJoined={(joined) => {
            retry()
            onJoined(joined)
          }}
        />
      }
    />
  )
}
