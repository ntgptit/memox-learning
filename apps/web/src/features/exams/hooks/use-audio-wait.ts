import { useEffect, useState } from 'react'

const AUDIO_WAIT_LIMIT_MS = 30_000

export interface AudioLoad {
  mediaId: string
  status: 'loading' | 'ready' | 'failed'
}

export function useAudioWait(audioId: string | null) {
  const [audioStatus, setAudioStatus] = useState<AudioLoad | null>(null)
  const [timedOutId, setTimedOutId] = useState<string | null>(null)
  const settled = audioStatus !== null && audioStatus.mediaId === audioId && audioStatus.status !== 'loading'
  const audioWaiting = audioId !== null && !settled && timedOutId !== audioId

  useEffect(() => {
    if (!audioWaiting) return
    const timer = window.setTimeout(() => setTimedOutId(audioId), AUDIO_WAIT_LIMIT_MS)
    return () => window.clearTimeout(timer)
  }, [audioWaiting, audioId])

  return { audioWaiting, setAudioStatus }
}
