export function searchKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLocaleLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function queryWords(query: string): string[] {
  return searchKey(query).split(' ').filter((word) => word !== '')
}

type CharacterClass = 'cjk' | 'letter' | 'digit' | 'other'

function classOf(character: string | undefined): CharacterClass {
  if (character === undefined) return 'other'
  if (/[\p{Script=Hangul}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(character)) return 'cjk'
  if (/\p{N}/u.test(character)) return 'digit'
  if (/\p{L}/u.test(character)) return 'letter'
  return 'other'
}

function startsWord(text: string, at: number, word: string): boolean {
  const first = classOf(word[0])
  if (first === 'cjk' || at === 0) return true
  return classOf(text[at - 1]) !== first
}

function endsWord(text: string, at: number, word: string): boolean {
  const last = classOf(word.at(-1))
  if (last === 'cjk') return true
  return classOf(text[at + word.length]) !== last
}

function findWordStart(text: string, word: string, from = 0): number {
  for (let at = text.indexOf(word, from); at !== -1; at = text.indexOf(word, at + 1)) if (startsWord(text, at, word)) return at
  return -1
}

function findWhole(text: string, phrase: string): number {
  for (let at = text.indexOf(phrase); at !== -1; at = text.indexOf(phrase, at + 1)) if (startsWord(text, at, phrase) && endsWord(text, at, phrase)) return at
  return -1
}

export function matchesQuery(haystack: string, query: string): boolean {
  const words = queryWords(query)
  if (words.length === 0) return false
  const key = searchKey(haystack)
  return words.every((word) => findWordStart(key, word) !== -1)
}

export interface SearchableSide {
  text: string
  transcription: string | null
  example: string | null
  note: string | null
}

export function cardSearchText(sides: readonly SearchableSide[]): string {
  return sides.flatMap((side) => [side.text, side.transcription ?? '', side.example ?? '', side.note ?? '']).join(' ')
}

export type RankableSide = SearchableSide

export type CardRank = readonly number[]

const FIELD_WEIGHT = { firstText: 0, secondText: 1, transcription: 2, extra: 3 } as const
const SEGMENT_BREAK = /[/;,()·:|\n]+/

export function rankCard(sides: readonly [RankableSide, RankableSide], query: string): CardRank | null {
  const words = queryWords(query)
  if (words.length === 0 || !matchesQuery(cardSearchText(sides), query)) return null
  const phrase = words.join(' ')
  const typed = query.normalize('NFC').toLocaleLowerCase().replace(/\s+/g, ' ').trim()
  const fields: { text: string; weight: number }[] = []
  sides.forEach((side, index) => {
    fields.push({ text: side.text, weight: index === 0 ? FIELD_WEIGHT.firstText : FIELD_WEIGHT.secondText })
    if (side.transcription !== null) fields.push({ text: side.transcription, weight: FIELD_WEIGHT.transcription })
    if (side.example !== null) fields.push({ text: side.example, weight: FIELD_WEIGHT.extra })
    if (side.note !== null) fields.push({ text: side.note, weight: FIELD_WEIGHT.extra })
  })
  let best: number[] = [1, -FIELD_WEIGHT.extra, 0, -Infinity, -Infinity]
  for (const field of fields) {
    const key = searchKey(field.text)
    let level = 0
    let segmentWords = Infinity
    let place = Infinity
    const segments = key.split(SEGMENT_BREAK).map((segment) => segment.trim())
    if (key === phrase || segments.includes(phrase)) {
      level = 5
      segmentWords = words.length
      place = key.indexOf(phrase)
    } else if (findWhole(key, phrase) !== -1) {
      level = 4
      place = findWhole(key, phrase)
      segmentWords = Math.min(...segments.filter((segment) => findWhole(segment, phrase) !== -1).map((segment) => segment.split(' ').length), Infinity)
    } else if (findWordStart(key, phrase) !== -1) {
      level = 3
      place = findWordStart(key, phrase)
    } else if (words.every((word) => findWordStart(key, word) !== -1)) {
      level = 2
      place = Math.min(...words.map((word) => findWordStart(key, word)))
    }
    if (level === 0) continue
    const asTyped = level >= 3 && field.text.normalize('NFC').toLocaleLowerCase().replace(/\s+/g, ' ').includes(typed) ? 1 : 0
    const rank = [level, -field.weight, asTyped, -segmentWords, -place]
    if (compareRanks(rank, best) > 0) best = rank
  }
  return best
}

export function compareRanks(a: CardRank, b: CardRank): number {
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0)
    if (difference !== 0 && !Number.isNaN(difference)) return difference
  }
  return 0
}

export function filterCards<T extends { first: SearchableSide; second: SearchableSide }>(cards: readonly T[], query: string): T[] {
  if (searchKey(query) === '') return [...cards]
  return cards.filter((card) => matchesQuery(cardSearchText([card.first, card.second]), query))
}

export interface MatchRange {
  start: number
  end: number
}

export function matchRanges(text: string, query: string): MatchRange[] {
  const words = queryWords(query)
  if (words.length === 0) return []
  let folded = ''
  const owner: Array<[number, number]> = []
  let index = 0
  for (const character of text) {
    const piece = foldCharacter(character)
    for (let k = 0; k < piece.length; k += 1) owner.push([index, index + character.length])
    folded += piece
    index += character.length
  }
  const ranges: MatchRange[] = []
  const mark = (needle: string, at: number) => ranges.push({ start: owner[at]![0], end: past(text, owner[at + needle.length - 1]![1]) })
  const spaced = folded.replace(/\s/g, ' ')
  const phrase = words.join(' ')
  if (words.length > 1) {
    for (let at = spaced.indexOf(phrase); at !== -1; at = spaced.indexOf(phrase, at + 1)) if (startsWord(spaced, at, phrase)) mark(phrase, at)
  }
  if (ranges.length === 0) {
    for (const word of words) {
      for (let at = folded.indexOf(word); at !== -1; at = folded.indexOf(word, at + 1)) {
        if (word.length === 1 ? !standsAlone(folded, at) : !startsWord(folded, at, word)) continue
        mark(word, at)
      }
    }
  }
  ranges.sort((a, b) => a.start - b.start || a.end - b.end)
  const merged: MatchRange[] = []
  for (const range of ranges) {
    const last = merged.at(-1)
    if (last !== undefined && range.start <= last.end) last.end = Math.max(last.end, range.end)
    else merged.push({ ...range })
  }
  return merged
}

function standsAlone(folded: string, at: number): boolean {
  const isWordCharacter = (character: string | undefined) => character !== undefined && /[\p{L}\p{N}]/u.test(character)
  return !isWordCharacter(folded[at - 1]) && !isWordCharacter(folded[at + 1])
}

function past(text: string, end: number): number {
  let at = end
  while (at < text.length) {
    const character = String.fromCodePoint(text.codePointAt(at)!)
    if (foldCharacter(character) !== '') break
    at += character.length
  }
  return at
}

function foldCharacter(character: string): string {
  return character
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLocaleLowerCase()
}
