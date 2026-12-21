const GENERIC_FIRST_WORDS = new Set(['lớp', 'class'])

const CODE_MAX = 3

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

function firstGrapheme(word: string): string {
  return graphemes.segment(word)[Symbol.iterator]().next().value?.segment ?? ''
}

function wordsOf(name: string): string[] {
  return name
    .normalize('NFC')
    .split(/\s+/)
    .map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter((word) => word !== '')
}

export function classMark(name: string): string {
  const words = wordsOf(name)
  const code = words.findLast((word) => /\p{N}/u.test(word) && Array.from(word).length <= CODE_MAX)
  if (code !== undefined) return code.toUpperCase()
  const first = words[0]
  const significant = words.length > 1 && first !== undefined && GENERIC_FIRST_WORDS.has(first.toLowerCase()) ? words.slice(1) : words
  return significant
    .slice(0, 2)
    .map(firstGrapheme)
    .join('')
    .toUpperCase()
}
