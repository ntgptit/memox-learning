import { createContext, use, type CSSProperties } from 'react'

import { CARD_FONT_MODIFIER_DEFAULT, cardFontOffsetPx } from '@/shared/lib/card-font'

export const CardFontContext = createContext<(languageCode: string) => number>(() => CARD_FONT_MODIFIER_DEFAULT)

export function useCardFontStyle(languageCode: string): CSSProperties | undefined {
  const offset = cardFontOffsetPx(use(CardFontContext)(languageCode))
  return offset === 0 ? undefined : ({ '--card-font-offset': `${offset}px` } as CSSProperties)
}
