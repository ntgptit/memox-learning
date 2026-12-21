import { useEffect } from 'react'

import { deviceLog } from '@/infrastructure/logging/device-log'

import { useAppSync } from './sync-context'

export function DeviceLogAttach() {
  const { state } = useAppSync()
  const database = state.status === 'ready' ? state.database : null
  useEffect(() => {
    deviceLog.attach(database)
    return () => deviceLog.attach(null)
  }, [database])
  return null
}
