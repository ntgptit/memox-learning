import type { AttemptMode } from './exam-model'

export const STRICT_MOCK_AUDIO_PLAYS = 2

export function strictAudioPlayLimit(mode: AttemptMode, strictMock: boolean): number | null {
  return mode === 'mock' && strictMock ? STRICT_MOCK_AUDIO_PLAYS : null
}

export function canPlayAudio(playCount: number, limit: number | null): boolean {
  return limit === null || playCount < limit
}
