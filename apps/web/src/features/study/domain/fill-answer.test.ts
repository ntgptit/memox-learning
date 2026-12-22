import { describe, expect, it } from 'vitest'

import { fillCaseSensitive, fillOutcome, fillStays, fillWrongParts, isCaseSensitiveByDefault, isFillAnswerCorrect, type FillResolution } from './fill-answer'

describe('isFillAnswerCorrect — whole answer', () => {
  it.each([
    ['run', 'run'],
    ['  run ', 'run'],
    ['Run', 'run'],
    ['run', '(to) run'],
    ['to run', 'to run [verb]'],
    ['dont', "don't"],
    ['hello world', 'hello,   world!'],
    ['flourish', 'flourish {v} <formal>'],
  ])('%j matches %j', (typed, answer) => {
    expect(isFillAnswerCorrect(typed, answer)).toBe(true)
  })

  it.each([
    ['', 'run'],
    ['   ', 'run'],
    ['(run)', 'run'],
    ['runn', 'run'],
    ['ru', 'run'],
  ])('%j does not match %j', (typed, answer) => {
    expect(isFillAnswerCorrect(typed, answer)).toBe(false)
  })
})

describe('isFillAnswerCorrect — Korean', () => {
  const ko = { lang: 'ko' }

  it('matches Hangul typed composed or decomposed (jamo, as macOS and some IMEs produce)', () => {
    const decomposed = '한국어'.normalize('NFD')
    expect(decomposed).not.toBe('한국어')
    expect(isFillAnswerCorrect(decomposed, '한국어', ko)).toBe(true)
    expect(isFillAnswerCorrect('한국어', decomposed, ko)).toBe(true)
  })

  it('tells different syllables apart: no partial credit for a missing final consonant', () => {
    expect(isFillAnswerCorrect('하', '한', ko)).toBe(false)
    expect(isFillAnswerCorrect('한국', '한국어', ko)).toBe(false)
  })

  it('ignores the tilde and hyphen of word-list patterns, brackets and spacing', () => {
    expect(isFillAnswerCorrect('하다', '~하다', ko)).toBe(true)
    expect(isFillAnswerCorrect('~하다', '하다', ko)).toBe(true)
    expect(isFillAnswerCorrect('-에', '～에', ko)).toBe(true)
    expect(isFillAnswerCorrect('공부하다', '공부하다 (study)', ko)).toBe(true)
    expect(isFillAnswerCorrect('  공부 하다 ', '공부 하다', ko)).toBe(true)
  })

  it('accepts a subset of comma-separated meanings, like any other language', () => {
    expect(isFillAnswerCorrect('학교', '학교, 학원', ko)).toBe(true)
    expect(isFillAnswerCorrect('학교; 학원', '학교, 학원', ko)).toBe(true)
    expect(isFillAnswerCorrect('학교, 병원', '학교, 학원', ko)).toBe(false)
  })

  it('has no case: Korean is never case-sensitive by default', () => {
    expect(isCaseSensitiveByDefault('ko')).toBe(false)
    expect(isCaseSensitiveByDefault('ko-KR')).toBe(false)
  })
})

describe('isFillAnswerCorrect — Vietnamese', () => {
  it('treats composed and decomposed input as the same text', () => {
    expect(isFillAnswerCorrect('tiếng việt', 'Tiếng Việt')).toBe(true)
  })

  it('counts tone marks: ma, má and mà are different words', () => {
    expect(isFillAnswerCorrect('ma', 'má')).toBe(false)
    expect(isFillAnswerCorrect('mà', 'má')).toBe(false)
    expect(isFillAnswerCorrect('má', 'má')).toBe(true)
  })

  it('folds case of letters with diacritics', () => {
    expect(isFillAnswerCorrect('ĐƯỜNG', 'đường', { lang: 'vi' })).toBe(true)
  })
})

describe('isFillAnswerCorrect — several meanings', () => {
  const answer = 'phát triển, thịnh vượng; hưng thịnh'

  it('accepts any subset of the meanings in any order', () => {
    expect(isFillAnswerCorrect('thịnh vượng', answer)).toBe(true)
    expect(isFillAnswerCorrect('hưng thịnh, phát triển', answer)).toBe(true)
    expect(isFillAnswerCorrect('phát triển; thịnh vượng; hưng thịnh', answer)).toBe(true)
  })

  it('rejects a meaning that is not in the answer', () => {
    expect(isFillAnswerCorrect('phát triển, lớn lên', answer)).toBe(false)
  })

  it('uses the configured separators only', () => {
    expect(isFillAnswerCorrect('a', 'a / b', { separators: ['/'] })).toBe(true)
    expect(isFillAnswerCorrect('a', 'a / b')).toBe(false)
    expect(isFillAnswerCorrect('a', 'a, b', { separators: [] })).toBe(false)
  })

  it('ignores empty parts left by trailing separators', () => {
    expect(isFillAnswerCorrect('a,', 'a, b')).toBe(true)
    expect(isFillAnswerCorrect(',', 'a, b')).toBe(false)
  })
})

describe('isFillAnswerCorrect — brackets', () => {
  const ko = { lang: 'ko' }

  it('drops a note in brackets before it splits the meanings, so a comma inside the note splits nothing', () => {
    expect(isFillAnswerCorrect('사과', '사과 (과일, 빨간), 배', ko)).toBe(true)
    expect(isFillAnswerCorrect('배, 사과', '사과 (과일, 빨간), 배', ko)).toBe(true)
    expect(isFillAnswerCorrect('빨간', '사과 (과일, 빨간), 배', ko)).toBe(false)
    expect(isFillAnswerCorrect('사과 (과일, 빨간)', '사과, 배', ko)).toBe(true)
  })

  it('reads full-width brackets as brackets', () => {
    expect(isFillAnswerCorrect('사과', '사과（과일）', ko)).toBe(true)
    expect(isFillAnswerCorrect('사과', '사과 ［과일, 빨간］, 배', ko)).toBe(true)
  })

  it('compares the text itself when the whole answer is in brackets or is punctuation', () => {
    expect(isFillAnswerCorrect('주', '(주)', ko)).toBe(true)
    expect(isFillAnswerCorrect('(주)', '(주)', ko)).toBe(true)
    expect(isFillAnswerCorrect('유', '(주)', ko)).toBe(false)
    expect(isFillAnswerCorrect('?', '?')).toBe(true)
    expect(isFillAnswerCorrect('!', '?')).toBe(false)
    expect(isFillAnswerCorrect('', '?')).toBe(false)
  })

  it('takes a grammar form with or without its optional syllable', () => {
    for (const typed of ['로', '으로', '(으)로']) expect(isFillAnswerCorrect(typed, '(으)로', ko)).toBe(true)
    expect(isFillAnswerCorrect('이로', '(으)로', ko)).toBe(false)
    expect(isFillAnswerCorrect('먹다', '먹(었)다', ko)).toBe(true)
    expect(isFillAnswerCorrect('먹었다', '먹(었)다', ko)).toBe(true)
    expect(isFillAnswerCorrect('이나', '(으)로, (이)나', ko)).toBe(true)
  })

  it('still leaves out a Korean note that no syllable follows', () => {
    expect(isFillAnswerCorrect('사과과일', '사과(과일)', ko)).toBe(false)
    expect(isFillAnswerCorrect('과일 사과', '(과일) 사과', ko)).toBe(false)
  })
})

describe('fillCaseSensitive (Q-B6, Q-C1, AC-F12)', () => {
  it('uses the language\'s own choice first, matching the base of the code', () => {
    expect(fillCaseSensitive('de', { de: false })).toBe(false)
    expect(fillCaseSensitive('en-US', { en: true })).toBe(true)
    expect(fillCaseSensitive('DE-at', { de: false })).toBe(false)
  })

  it('without an own value only German is case-sensitive; no saved mode changes that', () => {
    expect(fillCaseSensitive('de', {})).toBe(true)
    expect(fillCaseSensitive('en', {})).toBe(false)
    expect(fillCaseSensitive('de')).toBe(true)
    expect(fillCaseSensitive(undefined)).toBe(false)
    expect(fillCaseSensitive('en', { de: true })).toBe(false)
  })

  it('drives the grading when no explicit caseSensitive is given', () => {
    expect(isFillAnswerCorrect('hund', 'Hund', { lang: 'de', caseByLanguage: { de: false } })).toBe(true)
    expect(isFillAnswerCorrect('run', 'Run', { lang: 'en', caseByLanguage: { en: true } })).toBe(false)
    expect(isFillAnswerCorrect('run', 'Run', { lang: 'en', caseByLanguage: { en: true }, caseSensitive: false })).toBe(true)
  })
})

describe('case sensitivity', () => {
  it('is on by default only for German', () => {
    expect(isCaseSensitiveByDefault('de')).toBe(true)
    expect(isCaseSensitiveByDefault('de-AT')).toBe(true)
    expect(isCaseSensitiveByDefault('en')).toBe(false)
    expect(isCaseSensitiveByDefault(undefined)).toBe(false)
  })

  it('applies to German answers unless overridden', () => {
    expect(isFillAnswerCorrect('hund', 'Hund', { lang: 'de' })).toBe(false)
    expect(isFillAnswerCorrect('Hund', 'Hund', { lang: 'de' })).toBe(true)
    expect(isFillAnswerCorrect('hund', 'Hund', { lang: 'de', caseSensitive: false })).toBe(true)
    expect(isFillAnswerCorrect('Run', 'run', { lang: 'en', caseSensitive: true })).toBe(false)
  })
})

describe('fillOutcome (table in §3.5)', () => {
  it.each<[FillResolution, 'learn' | 'review', string]>([
    ['typed_correct', 'learn', 'correct'],
    ['typed_correct', 'review', 'correct'],
    ['typed_wrong_then_retry', 'learn', 'replay_unrecorded'],
    ['typed_wrong_then_retry', 'review', 'wrong'],
    ['typed_wrong_then_i_was_right', 'learn', 'correct'],
    ['typed_wrong_then_i_was_right', 'review', 'correct'],
    ['revealed', 'learn', 'wrong'],
    ['revealed', 'review', 'wrong'],
  ])('%s in %s → %s', (resolution, mode, outcome) => {
    expect(fillOutcome(resolution, mode)).toBe(outcome)
  })
})

describe('fillStays (review modes)', () => {
  it('keeps the card for "Try again" and "Show answer", moves on for a right answer and "I was right"', () => {
    expect(fillStays('typed_wrong_then_retry')).toBe(true)
    expect(fillStays('revealed')).toBe(true)
    expect(fillStays('typed_correct')).toBe(false)
    expect(fillStays('typed_wrong_then_i_was_right')).toBe(false)
  })
})

describe('fillWrongParts — what the wrong-answer card marks (BR-TYPE-014)', () => {
  const wrongText = (segments: ReturnType<typeof fillWrongParts>) => segments.filter((segment) => segment.wrong).map((segment) => segment.text)
  const all = (segments: ReturnType<typeof fillWrongParts>) => segments.map((segment) => segment.text).join('')

  it('marks what follows the longest right start: "병언" for "병원" → "병" right, "언" wrong', () => {
    expect(fillWrongParts('병언', '병원', { lang: 'ko' })).toEqual([
      { text: '병', wrong: false },
      { text: '언', wrong: true },
    ])
  })

  it('a right start that stops early gets a wrong "?" for what is missing', () => {
    expect(fillWrongParts('병', '병원', { lang: 'ko' })).toEqual([
      { text: '병', wrong: false },
      { text: '?', wrong: true },
    ])
  })

  it('nothing right at the start: everything typed is wrong', () => {
    expect(wrongText(fillWrongParts('xyz', 'flourish', { lang: 'en' }))).toEqual(['xyz'])
  })

  it('typing too much: the extra tail is wrong', () => {
    expect(wrongText(fillWrongParts('병원이', '병원', { lang: 'ko' }))).toEqual(['이'])
  })

  it('compares as the check does: capitals do not count where the language ignores them', () => {
    expect(fillWrongParts('FLOUrisk', 'flourish', { lang: 'en' })).toEqual([
      { text: 'FLOUris', wrong: false },
      { text: 'k', wrong: true },
    ])
  })

  it('marks against the optional form that fits best, and does not split inside brackets', () => {
    expect(fillWrongParts('으러', '(으)로', { lang: 'ko' })).toEqual([
      { text: '으', wrong: false },
      { text: '러', wrong: true },
    ])
    expect(wrongText(fillWrongParts('사과, 빨간', '사과 (과일, 빨간), 배', { lang: 'ko' }))).toEqual([' 빨간'])
  })

  it('several typed parts: each part that is no meaning of the answer is wrong, the separators stay', () => {
    const segments = fillWrongParts('thịnh vượng, sai', 'phát triển, thịnh vượng', { lang: 'vi' })
    expect(all(segments)).toBe('thịnh vượng, sai')
    expect(wrongText(segments)).toEqual([' sai'])
  })
})
