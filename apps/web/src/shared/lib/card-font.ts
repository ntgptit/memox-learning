export const CARD_FONT_MODIFIER_MIN = -5
export const CARD_FONT_MODIFIER_MAX = 10
export const CARD_FONT_MODIFIER_DEFAULT = 3
export const CARD_FONT_STEP_PX = 2

export function isCardFontModifiers(value: unknown): value is Record<string, number> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  return Object.entries(value).every(([code, modifier]) => code !== '' && typeof modifier === 'number' && Number.isFinite(modifier))
}

export function clampCardFontModifier(value: number): number {
  if (!Number.isFinite(value)) return CARD_FONT_MODIFIER_DEFAULT
  return Math.min(CARD_FONT_MODIFIER_MAX, Math.max(CARD_FONT_MODIFIER_MIN, Math.round(value)))
}

export function cardFontModifierOf(modifiers: Readonly<Record<string, number>>, languageCode: string): number {
  const stored = modifiers[languageCode.toLowerCase()]
  return stored === undefined ? CARD_FONT_MODIFIER_DEFAULT : clampCardFontModifier(stored)
}

export function cardFontOffsetPx(modifier: number): number {
  return CARD_FONT_STEP_PX * (clampCardFontModifier(modifier) - CARD_FONT_MODIFIER_DEFAULT)
}

export function withCardFontModifier(modifiers: Readonly<Record<string, number>>, languageCode: string, modifier: number): Record<string, number> {
  return { ...modifiers, [languageCode.toLowerCase()]: clampCardFontModifier(modifier) }
}
