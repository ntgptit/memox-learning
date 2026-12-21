export type TextDirection = 'ltr' | 'rtl'

export interface FlashcardFace {
  text: string
  lang: string
  dir: TextDirection
  languageLabel: string
  transcription?: string
  example?: string
}
