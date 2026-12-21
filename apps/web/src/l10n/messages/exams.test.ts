import { describe, expect, it } from 'vitest'

import { en, ko, vi } from './exams'

const FIGURE = /\d+\s?(-?min(ute)?s?\b|phút|분|câu|điểm|문항|점|questions?\b|points?\b)/i

describe('exam strings', () => {
  it('take every duration, question count and score as a placeholder, never as a written number', () => {
    const written = [vi, en, ko].flatMap((locale) => Object.entries(locale).filter(([, text]) => FIGURE.test(text)).map(([key, text]) => `${key}: ${text}`))
    expect(written).toEqual([])
  })
})
