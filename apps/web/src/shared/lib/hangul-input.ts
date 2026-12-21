import { assemble, removeLastCharacter } from 'es-hangul'

export const HANGUL_NUMBER_ROW: HangulRow = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']

export type HangulRow = readonly string[]

export const HANGUL_ROWS: { readonly plain: readonly HangulRow[]; readonly shifted: readonly HangulRow[] } = {
  plain: [
    ['ㅂ', 'ㅈ', 'ㄷ', 'ㄱ', 'ㅅ', 'ㅛ', 'ㅕ', 'ㅑ', 'ㅐ', 'ㅔ'],
    ['ㅁ', 'ㄴ', 'ㅇ', 'ㄹ', 'ㅎ', 'ㅗ', 'ㅓ', 'ㅏ', 'ㅣ'],
    ['ㅋ', 'ㅌ', 'ㅊ', 'ㅍ', 'ㅠ', 'ㅜ', 'ㅡ'],
  ],
  shifted: [
    ['ㅃ', 'ㅉ', 'ㄸ', 'ㄲ', 'ㅆ', 'ㅛ', 'ㅕ', 'ㅑ', 'ㅒ', 'ㅖ'],
    ['ㅁ', 'ㄴ', 'ㅇ', 'ㄹ', 'ㅎ', 'ㅗ', 'ㅓ', 'ㅏ', 'ㅣ'],
    ['ㅋ', 'ㅌ', 'ㅊ', 'ㅍ', 'ㅠ', 'ㅜ', 'ㅡ'],
  ],
}

export function isKoreanLanguage(lang: string): boolean {
  return lang.split(/[-_]/)[0]?.toLowerCase() === 'ko'
}

export function typeHangulKey(text: string, key: string): string {
  return key === ' ' ? `${text} ` : assemble([text, key])
}

export function eraseHangulKey(text: string): string {
  return removeLastCharacter(text)
}

export interface CaretText {
  value: string
  selectionStart: number
  selectionEnd: number
}

const isJamo = (key: string) => key.length === 1 && key >= '\u3131' && key <= '\u3163'

const at = (before: string, after: string): CaretText => ({ value: before + after, selectionStart: before.length, selectionEnd: before.length })

export function typeHangulAt(field: CaretText, key: string, joinBefore: boolean): CaretText {
  const before = field.value.slice(0, field.selectionStart)
  const after = field.value.slice(field.selectionEnd)
  const join = joinBefore && isJamo(key) && field.selectionStart === field.selectionEnd
  return at(join ? typeHangulKey(before, key) : before + key, after)
}

export function eraseHangulAt(field: CaretText, joinBefore: boolean): CaretText {
  const before = field.value.slice(0, field.selectionStart)
  const after = field.value.slice(field.selectionEnd)
  if (field.selectionStart !== field.selectionEnd) return at(before, after)
  if (joinBefore) return at(eraseHangulKey(before), after)
  return at(Array.from(before).slice(0, -1).join(''), after)
}
