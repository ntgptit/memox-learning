import { describe, expect, it } from 'vitest'

import { compareRanks, filterCards, matchRanges, matchesQuery, rankCard, searchKey } from './card-search'

describe('searchKey', () => {
  it('folds case, diacritics, đ and extra spaces', () => {
    expect(searchKey('  Đường   Phố ')).toBe('duong pho')
    expect(searchKey('Über')).toBe('uber')
    expect(searchKey('été')).toBe('ete')
  })
})

describe('matchesQuery', () => {
  it('needs every query word somewhere in the text', () => {
    expect(matchesQuery('phát triển mạnh, thịnh vượng', 'thinh phat')).toBe(true)
    expect(matchesQuery('phát triển', 'phat lon')).toBe(false)
    expect(matchesQuery('flourish', 'FLOUR')).toBe(true)
  })

  it('matches nothing for a blank query', () => {
    expect(matchesQuery('anything', '   ')).toBe(false)
  })
})

describe('filterCards', () => {
  const side = (text: string, extra: Partial<{ transcription: string; example: string; note: string }> = {}) => ({
    text,
    transcription: extra.transcription ?? null,
    example: extra.example ?? null,
    note: extra.note ?? null,
  })
  const cards = [
    { id: 'a', first: side('road', { example: 'a long road' }), second: side('đường') },
    { id: 'b', first: side('flower'), second: side('hoa', { note: 'garden' }) },
  ]

  it('keeps every card for a blank query', () => {
    expect(filterCards(cards, '  ').map((card) => card.id)).toEqual(['a', 'b'])
  })

  it('matches across both sides and every field, ignoring diacritics', () => {
    expect(filterCards(cards, 'duong').map((card) => card.id)).toEqual(['a'])
    expect(filterCards(cards, 'long duong').map((card) => card.id)).toEqual(['a'])
    expect(filterCards(cards, 'GARDEN').map((card) => card.id)).toEqual(['b'])
    expect(filterCards(cards, 'tree')).toEqual([])
  })

  it('searches Hangul by syllables, composed or decomposed, case-insensitively for Latin romanisation', () => {
    expect(matchesQuery('한국어 (Hangugeo)', '한국')).toBe(true)
    expect(matchesQuery('한국어', '한국어'.normalize('NFD'))).toBe(true)
    expect(matchesQuery('한국어', '한국어'.normalize('NFD').slice(0, 4))).toBe(true)
    expect(matchesQuery('한국어 (Hangugeo)', 'hangugeo')).toBe(true)
    expect(matchesQuery('학교', '한국')).toBe(false)
  })
})

describe('matchRanges', () => {
  const marked = (text: string, query: string) => matchRanges(text, query).map((range) => text.slice(range.start, range.end))

  it('marks a word typed without its tone marks on the accented text', () => {
    expect(marked('bác sĩ', 'bac')).toEqual(['bác'])
    expect(marked('Đường phố', 'duong')).toEqual(['Đường'])
  })

  it('marks every occurrence of every word, merged and in order', () => {
    expect(marked('bệnh viện, viện', 'vien benh')).toEqual(['bệnh', 'viện', 'viện'])
    expect(marked('aaa', 'aa')).toEqual(['aa'])
  })

  it('keeps decomposed marks inside the range and ignores case', () => {
    const decomposed = 'Bác'.normalize('NFD')
    expect(marked(decomposed, 'BAC')).toEqual([decomposed])
    const accentLast = 'má ơi'.normalize('NFD')
    expect(marked(accentLast, 'ma')).toEqual(['má'.normalize('NFD')])
  })

  it('marks a one-character word only as a token of its own, not inside other words', () => {
    expect(marked('단어1001', '1')).toEqual([])
    expect(marked('nghĩa 1', 'nghia 1')).toEqual(['nghĩa 1'])
    expect(marked('lesson 1, part 12', '1')).toEqual(['1'])
    expect(marked('단어1001', '10')).toEqual(['10'])
  })

  it('marks Korean and nothing for a blank query or no match', () => {
    expect(marked('병원에 가요', '병원')).toEqual(['병원'])
    expect(matchRanges('bác sĩ', '   ')).toEqual([])
    expect(matchRanges('bác sĩ', 'xyz')).toEqual([])
  })
})

describe('whole words', () => {
  it('matches where a word starts, not inside another word', () => {
    expect(matchesQuery('công ty', 'cong')).toBe(true)
    expect(matchesQuery('không', 'ong')).toBe(false)
    expect(matchesQuery('flourish', 'flour')).toBe(true)
  })

  it('matches Korean inside a word, written without spaces', () => {
    expect(matchesQuery('성공하다', '공')).toBe(true)
  })
})

describe('the phrase is marked whole', () => {
  const marked = (text: string, query: string) => matchRanges(text, query).map((range) => text.slice(range.start, range.end))

  it('marks the phrase, not its words elsewhere', () => {
    expect(marked('Sự thành công; thành phố, công ty', 'thanh cong')).toEqual(['thành công'])
  })

  it('marks the words one by one when the phrase is nowhere', () => {
    expect(marked('Nhân viên công ty, thành viên', 'thanh cong')).toEqual(['công', 'thành'])
  })
})

describe('rankCard', () => {
  const side = (text: string, note: string | null = null) => ({ text, transcription: null, example: null, note })
  const rank = (front: string, back: string, query: string) => rankCard([side(front), side(back)], query)
  const order = (cards: Record<string, [string, string]>, query: string) =>
    Object.entries(cards)
      .map(([name, [front, back]]) => ({ name, rank: rank(front, back, query) }))
      .filter((entry) => entry.rank !== null)
      .sort((a, b) => compareRanks(b.rank!, a.rank!))
      .map((entry) => entry.name)

  it('puts a meaning that is the phrase before the phrase inside a meaning, before the words apart', () => {
    expect(
      order(
        {
          employee: ['직원', 'Nhân viên (người làm việc ở công ty; Viên: thành viên)'],
          whether: ['여부', 'Có hay không (성공 여부: thành công hay không)'],
          success: ['성공', 'Success / Thành công (Danh từ)'],
          successful: ['성공적', 'Successful / Mang tính thành công'],
        },
        'thành công',
      ),
    ).toEqual(['success', 'successful', 'whether', 'employee'])
  })

  it('puts a match on the front before one on the back, and none for no match', () => {
    expect(order({ back: ['성공', 'thành công'], front: ['thành công', '성공'] }, 'thanh cong')).toEqual(['front', 'back'])
    expect(rank('road', 'đường', 'tree')).toBeNull()
  })

  it('prefers the text typed with its marks', () => {
    expect(order({ plain: ['ban', 'x'], marked: ['bán', 'x'] }, 'bán')).toEqual(['marked', 'plain'])
  })
})
