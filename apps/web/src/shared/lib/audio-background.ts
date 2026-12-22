export type AudioBackgroundPolicy = 'keep-playing' | 'pause-and-hold'

export interface BackgroundAudioPlayer {
  hold: () => void
}

export interface AudioBackgroundStrategy {
  onHidden: (player: BackgroundAudioPlayer) => void
  mayStart: (hidden: boolean) => boolean
}

export const DEFAULT_AUDIO_BACKGROUND_POLICY: AudioBackgroundPolicy = 'keep-playing'

const STRATEGIES: Record<AudioBackgroundPolicy, AudioBackgroundStrategy> = {
  'keep-playing': {
    onHidden: () => undefined,
    mayStart: () => true,
  },
  'pause-and-hold': {
    onHidden: (player) => player.hold(),
    mayStart: (hidden) => !hidden,
  },
}

export function createAudioBackgroundStrategy(policy: AudioBackgroundPolicy = DEFAULT_AUDIO_BACKGROUND_POLICY): AudioBackgroundStrategy {
  return STRATEGIES[policy]
}
