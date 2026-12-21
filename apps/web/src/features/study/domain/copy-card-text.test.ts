import { describe, expect, it } from 'vitest'

import { copyCardText } from './copy-card-text'

describe('copyCardText (AC-F4, BR-GSES-024)', () => {
  it('writes text(transcription)[note] for each side, joined by a comma and a newline', () => {
    expect(copyCardText({ text: '사과', transcription: 'sagwa', comment: 'noun' }, { text: 'apple', transcription: 'ˈæp.əl', comment: 'fruit' })).toBe(
      '사과(sagwa)[noun],\napple(ˈæp.əl)[fruit]',
    )
  })

  it('leaves out the brackets of what a side does not have', () => {
    expect(copyCardText({ text: 'Haus' }, { text: 'house', comment: 'n.' })).toBe('Haus,\nhouse[n.]')
    expect(copyCardText({ text: 'a', transcription: '', comment: '' }, { text: 'b', transcription: 'bi' })).toBe('a,\nb(bi)')
  })
})
