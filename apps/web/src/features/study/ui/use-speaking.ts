import { createContext, use } from 'react'

export const SpeakingContext = createContext(false)

export function useSpeaking(): boolean {
  return use(SpeakingContext)
}
