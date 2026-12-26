import { BookAudioCapsuleView } from '../primitives/book-audio-capsule-view.tsx'
import type { AudioTriggerStrategy } from './contracts.ts'

export const capsuleAudioStrategy: AudioTriggerStrategy = {
  id: 'capsule',
  Render: BookAudioCapsuleView,
}
