import { describe, expect, it } from 'vitest'

import { buildGuessOptions, GUESS_MAX_OPTIONS, refreshGuessOptions } from './guess-options'

const option = (cardId: string, text = `answer ${cardId}`) => ({ cardId, text })
const pool = Array.from({ length: 12 }, (_, index) => option(`c${index}`))

describe('buildGuessOptions', () => {
  it('offers 5 options with the correct answer exactly once', () => {
    for (let run = 0; run < 20; run += 1) {
      const options = buildGuessOptions(pool[3]!, pool)
      expect(options).toHaveLength(GUESS_MAX_OPTIONS)
      expect(options.filter((item) => item.cardId === 'c3')).toHaveLength(1)
      expect(new Set(options.map((item) => item.cardId)).size).toBe(GUESS_MAX_OPTIONS)
    }
  })

  it('offers fewer options when the pool is small (1 card → 1 option)', () => {
    expect(buildGuessOptions(pool[0]!, pool.slice(0, 3))).toHaveLength(3)
    expect(buildGuessOptions(pool[0]!, [pool[0]!])).toEqual([pool[0]])
  })

  it('leaves out answers that read the same as the correct one or as each other', () => {
    const target = option('t', 'Run')
    const options = buildGuessOptions(target, [target, option('a', ' run '), option('b', 'walk'), option('c', 'Walk'), option('d', 'swim')])
    const texts = options.map((item) => item.text.trim().toLowerCase()).sort()
    expect(texts).toEqual(['run', 'swim', 'walk'])
    expect(options.find((item) => item.cardId === 'a')).toBeUndefined()
  })

  it('places the correct answer at different positions', () => {
    const positions = new Set(Array.from({ length: 50 }, () => buildGuessOptions(pool[0]!, pool).findIndex((item) => item.cardId === 'c0')))
    expect(positions.size).toBeGreaterThan(1)
  })

  it('tops the options up from the spare answers only when the session pool is too small (R2)', () => {
    const spare = [option('s1'), option('s2'), option('s3'), option('s4'), option('s5')]
    const small = buildGuessOptions(pool[0]!, pool.slice(0, 2), Math.random, spare)
    expect(small).toHaveLength(GUESS_MAX_OPTIONS)
    expect(small.map((item) => item.cardId)).toContain('c1')
    for (let run = 0; run < 20; run += 1) {
      expect(buildGuessOptions(pool[0]!, pool, Math.random, spare).some((item) => item.cardId.startsWith('s'))).toBe(false)
    }
  })

  it('does not repeat the correct answer or a duplicate text from the spare answers', () => {
    const target = option('t', 'Run')
    const options = buildGuessOptions(target, [], Math.random, [option('a', ' run '), option('b', 'walk'), option('c', 'Walk'), option('t', 'Run')])
    expect(options.map((item) => item.text.trim().toLowerCase()).sort()).toEqual(['run', 'walk'])
  })
})

describe('refreshGuessOptions', () => {
  const drawn = [option('a', 'cũ'), option('b', 'khác'), option('extra', 'ngoài phiên')]

  it('shows the edited text in the same places and keeps the options from outside the session', () => {
    expect(refreshGuessOptions(drawn, option('a', 'mới'), [option('a', 'mới'), option('b', 'khác')])).toEqual([option('a', 'mới'), option('b', 'khác'), option('extra', 'ngoài phiên')])
  })

  it('drops an option that now reads the same as the answer', () => {
    expect(refreshGuessOptions(drawn, option('a', ' Khác '), [option('a', ' Khác '), option('b', 'khác')]).map((item) => item.cardId)).toEqual(['a', 'extra'])
  })
})
