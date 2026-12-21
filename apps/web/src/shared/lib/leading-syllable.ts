const HANGUL_SYLLABLE = /\p{Script=Hangul}/u
const LETTER = /\p{L}/u

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

export function leadingSyllable(name: string): string {
  const parts = Array.from(graphemes.segment(name.trim()), (part) => part.segment)
  const hangul = parts.find((part) => HANGUL_SYLLABLE.test(part))
  if (hangul !== undefined) return hangul
  const letter = parts.find((part) => LETTER.test(part))
  return letter === undefined ? '' : letter.toLocaleUpperCase()
}
