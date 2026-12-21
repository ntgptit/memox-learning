import { describe, expect, it } from 'vitest'

import { MESSAGE_AREAS, MESSAGES, SUPPORTED_LOCALES } from './messages'

const KIND_WORDS = ['lớp', 'bộ thẻ', 'bộ gốc', 'bộ', 'đề', 'tờ đề', 'truyện', 'chương', 'class', 'deck', 'exam', 'story', 'chapter']
const NAME_VALUES = ['className', 'class_name', 'name', 'deckName', 'deck', 'examTitle', 'exam_title', 'title', 'story', 'storyTitle', 'chapter', 'format']
const KIND_BEFORE_NAME_ALLOWED: Readonly<Record<string, string>> = {
  'exam.hub.sample.label': '"Tờ đề {format}": format is the exam format of the catalogue ("TOPIK I", "TOPIK II"), never a word "đề"; the sheet is a picture of that format',
}
const KIND_BEFORE_NAME = new RegExp(`(?:^|[\\s({])(?:${KIND_WORDS.join('|')})\\s+\\{(?:${NAME_VALUES.join('|')})\\}`, 'iu')
const KOREAN_KIND_WORDS = ['클래스', '덱', '하위 덱', '시험', '시험지', '이야기', '챕터']
const KIND_AFTER_NAME = new RegExp(`\\{(?:${NAME_VALUES.join('|')})\\}\\s*(?:${KOREAN_KIND_WORDS.join('|')})(?=$|[\\s,.?!)]|(?:에서|에게|에|의|을|를|이|가|은|는|으로|로|와|과)(?=$|[\\s,.?!)]))`, 'u')
const SOURCE_LOCALE = 'vi'

type LocaleTable = Readonly<Record<string, string>>

function localesOf(area: object): [string, LocaleTable][] {
  return Object.entries(area as Record<string, LocaleTable>)
}

function argumentsOf(text: string): string[] {
  const names = new Set<string>()
  let index = 0

  function readMessage(closing: boolean) {
    while (index < text.length) {
      const char = text[index]
      if (char === "'" && /['{}#|]/.test(text[index + 1] ?? '')) {
        const end = text[index + 1] === "'" ? index + 1 : text.indexOf("'", index + 1)
        if (end === -1) throw new Error(`unclosed quote at ${index}`)
        index = end + 1
        continue
      }
      if (char === '}') {
        if (!closing) throw new Error(`unexpected } at ${index}`)
        return
      }
      index += 1
      if (char === '{') readArgument()
    }
    if (closing) throw new Error('unclosed {')
  }

  function readArgument() {
    const head = /^\s*([^\s,{}]+)\s*([,}])/.exec(text.slice(index))
    if (head === null) throw new Error(`bad argument at ${index}`)
    names.add(head[1] ?? '')
    index += head[0].length
    if (head[2] === '}') return
    const type = /^\s*(\w+)\s*/.exec(text.slice(index))
    if (type === null) throw new Error(`bad argument type at ${index}`)
    index += type[0].length
    if (text[index] === '}') {
      index += 1
      return
    }
    if (text[index] !== ',') throw new Error(`bad argument style at ${index}`)
    index += 1
    if (!['plural', 'selectordinal', 'select'].includes(type[1] ?? '')) {
      const end = text.indexOf('}', index)
      if (end === -1) throw new Error('unclosed argument style')
      index = end + 1
      return
    }
    for (;;) {
      const selector = /^\s*([^\s{}]+)\s*/.exec(text.slice(index))
      if (selector === null) break
      index += selector[0].length
      if (text[index] !== '{') throw new Error(`branch ${selector[1]} has no message`)
      index += 1
      readMessage(true)
      index += 1
    }
    const rest = /^\s*\}/.exec(text.slice(index))
    if (rest === null) throw new Error(`unclosed ${type[1]} at ${index}`)
    index += rest[0].length
  }

  readMessage(false)
  return [...names].sort()
}

describe('messages', () => {
  const areas = Object.entries(MESSAGE_AREAS)

  it('puts every text in exactly one area', () => {
    const seen = new Map<string, string>()
    const twice: string[] = []
    for (const [name, area] of areas) {
      for (const key of Object.keys(area.vi)) {
        const first = seen.get(key)
        if (first !== undefined) twice.push(`${key}: ${first} and ${name}`)
        seen.set(key, name)
      }
    }
    expect(twice).toEqual([])
  })

  it('has the same keys in every locale, area by area', () => {
    for (const [name, area] of areas) {
      const source = Object.keys(area.vi).sort()
      for (const [locale, table] of localesOf(area)) expect(Object.keys(table).sort(), `${name}.${locale}`).toEqual(source)
    }
  })

  it('keeps the arguments of the source text in every translation', () => {
    const drifted = areas.flatMap(([name, area]) => {
      const source = area.vi as LocaleTable
      return localesOf(area)
        .filter(([locale]) => locale !== SOURCE_LOCALE)
        .flatMap(([locale, table]) =>
          Object.entries(table)
            .filter(([key, text]) => source[key] !== undefined && argumentsOf(text).join(',') !== argumentsOf(source[key]).join(','))
            .map(([key, text]) => `${name}.${locale}:${key}: ${text}`),
        )
    })
    expect(drifted).toEqual([])
  })

  it('reads the arguments of plain, formatted, plural and select texts', () => {
    expect(argumentsOf('Hello {name}')).toEqual(['name'])
    expect(argumentsOf('{percent, number, ::percent scale/0.01}')).toEqual(['percent'])
    expect(argumentsOf('{count, plural, one {# card in {deck}} other {# cards}} by {date, date, short}')).toEqual(['count', 'date', 'deck'])
    expect(argumentsOf('{role, select, admin {Admin} other {{name}}}')).toEqual(['name', 'role'])
    expect(argumentsOf('{count, plural, other {# 장}}')).toEqual(['count'])
    expect(() => argumentsOf('{count, plural, other {# 장}')).toThrow()
    expect(() => argumentsOf('Hello {name')).toThrow()
    expect(argumentsOf("Curly brackets '{ }' and it''s {name}")).toEqual(['name'])
    expect(() => argumentsOf('Curly brackets { }')).toThrow()
  })

  it('merges the areas into the locales without losing a text', () => {
    const total = areas.reduce((sum, [, area]) => sum + Object.keys(area.vi).length, 0)
    expect(Object.keys(MESSAGES.vi)).toHaveLength(total)
    expect(Object.keys(MESSAGES.en)).toHaveLength(total)
  })

  it('has no empty text', () => {
    const empty = areas.flatMap(([name, area]) =>
      localesOf(area).flatMap(([locale, table]) =>
        Object.entries(table)
          .filter(([, text]) => text.trim() === '')
          .map(([key]) => `${name}.${locale}:${key}`),
      ),
    )
    expect(empty).toEqual([])
  })

  it('never puts a kind word right before a typed name ("Lớp {className}" would read "Lớp Lớp Sơ cấp 2A")', () => {
    const found = SUPPORTED_LOCALES.flatMap((locale) =>
      Object.entries(MESSAGES[locale])
        .filter(([key, text]) => KIND_BEFORE_NAME_ALLOWED[key] === undefined && (KIND_BEFORE_NAME.test(text) || KIND_AFTER_NAME.test(text)))
        .map(([key, text]) => `${locale}:${key}: ${text}`),
    )
    expect(found).toEqual([])
  })

  it('catches the pattern and keeps the allowed pairs current', () => {
    expect(KIND_BEFORE_NAME.test('Lớp {className} đang chờ bài của bạn.')).toBe(true)
    expect(KIND_BEFORE_NAME.test('Có 2 bài giao mới trong lớp {class_name}')).toBe(true)
    expect(KIND_BEFORE_NAME.test('Class {className} is waiting')).toBe(true)
    expect(KIND_BEFORE_NAME.test('{className} đang chờ bài của bạn.')).toBe(false)
    expect(KIND_BEFORE_NAME.test('Chương {number} trên {total}')).toBe(false)
    expect(KIND_BEFORE_NAME.test('Mã lớp {code}')).toBe(false)
    expect(KIND_AFTER_NAME.test('{className} 클래스에서 과제를 기다립니다.')).toBe(true)
    expect(KIND_AFTER_NAME.test('{title} 시험지')).toBe(true)
    expect(KIND_AFTER_NAME.test('{name}에 참여했습니다.')).toBe(false)
    expect(KIND_AFTER_NAME.test('클래스: {name}')).toBe(false)
    expect(KIND_AFTER_NAME.test('{name} 클래스명')).toBe(false)
    expect(KIND_BEFORE_NAME.test('Bài giao "{exam_title}"')).toBe(false)
    for (const key of Object.keys(KIND_BEFORE_NAME_ALLOWED)) expect(SUPPORTED_LOCALES.some((locale) => KIND_BEFORE_NAME.test(MESSAGES[locale][key as keyof typeof MESSAGES.vi]) || KIND_AFTER_NAME.test(MESSAGES[locale][key as keyof typeof MESSAGES.vi])), key).toBe(true)
  })
})
