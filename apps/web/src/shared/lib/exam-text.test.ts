import { describe, expect, it } from 'vitest'

import { isPassageText, parseExamText, pointsLayout } from './exam-text'

describe('exam text', () => {
  it('underlines what __ wraps', () => {
    expect(parseExamText('맞지 __않는__ 것')).toEqual([
      { text: '맞지 ', underline: false },
      { text: '않는', underline: true },
      { text: ' 것', underline: false },
    ])
    expect(parseExamText('__여자__의 __중심__')).toEqual([
      { text: '여자', underline: true },
      { text: '의 ', underline: false },
      { text: '중심', underline: true },
    ])
  })

  it('keeps a blank of three or more underscores as it is', () => {
    expect(parseExamText('나 : ______')).toEqual([{ text: '나 : ______', underline: false }])
    expect(parseExamText('가 : __a__ 나 : ______')).toEqual([
      { text: '가 : ', underline: false },
      { text: 'a', underline: true },
      { text: ' 나 : ______', underline: false },
    ])
  })

  it('keeps an unclosed marker and line breaks as they are', () => {
    expect(parseExamText('a __b')).toEqual([{ text: 'a __b', underline: false }])
    expect(parseExamText('(가) 하나\n(나) __둘__')).toEqual([
      { text: '(가) 하나\n(나) ', underline: false },
      { text: '둘', underline: true },
    ])
    expect(parseExamText('')).toEqual([])
  })
})

describe('points layout', () => {
  it('prints shared points once after the lead-in when every question of the group has them', () => {
    expect(pointsLayout([4, 4], true)).toEqual({ groupSuffix: 4, perQuestion: false })
  })

  it('prints points on each question when they differ, for a single question, or without a format', () => {
    expect(pointsLayout([4, 4, 3, 3], true)).toEqual({ groupSuffix: null, perQuestion: true })
    expect(pointsLayout([3], true)).toEqual({ groupSuffix: null, perQuestion: true })
    expect(pointsLayout([4, 4], false)).toEqual({ groupSuffix: null, perQuestion: true })
  })
})

describe('passage text', () => {
  it('is a text of several sentences or lines, not a single sentence', () => {
    expect(isPassageText('지난달 문을 연 박물관이 사랑을 받고 있다. 우표도 직접 만들 수 있다.')).toBe(true)
    expect(isPassageText('（가）첫째\n（나）둘째')).toBe(true)
    expect(isPassageText('윗글의 내용과 같은 것을 고르십시오.')).toBe(false)
    expect(isPassageText('TV 프로그램 방영 효과 ‘톡톡’, 인주시는 관광객 물결')).toBe(false)
    expect(isPassageText('')).toBe(false)
  })
})
