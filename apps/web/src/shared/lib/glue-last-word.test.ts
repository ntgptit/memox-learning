import { describe, expect, it } from 'vitest'

import { glueLastWord } from './glue-last-word'

describe('glueLastWord (24.2k: "Sơ cấp / 1" must not leave the number alone on a line)', () => {
  it('joins the last word to the one before with a no-break space', () => {
    expect(glueLastWord('Sơ cấp 1')).toBe('Sơ cấp 1')
    expect(glueLastWord('Trung cấp  2')).toBe('Trung cấp 2')
  })

  it('leaves one word and an empty text as they are', () => {
    expect(glueLastWord('TOPIK')).toBe('TOPIK')
    expect(glueLastWord('')).toBe('')
  })
})
