import { useEffect, useState } from 'react'

import { isSpeechSupported } from '@/shared/lib/speech'

export function useSpeechVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => (isSpeechSupported() ? (window.speechSynthesis.getVoices?.() ?? []) : []))
  useEffect(() => {
    if (!isSpeechSupported()) return
    const synthesis = window.speechSynthesis
    const update = () => setVoices(synthesis.getVoices?.() ?? [])
    update()
    synthesis.addEventListener?.('voiceschanged', update)
    return () => synthesis.removeEventListener?.('voiceschanged', update)
  }, [])
  return voices
}
