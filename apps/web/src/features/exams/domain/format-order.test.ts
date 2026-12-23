import { describe, expect, it } from 'vitest'

import { defaultFormat, recentFirst } from './format-order'

const formats = [{ id: 'topik-1' }, { id: 'topik-2' }, { id: 'eps' }]

describe('recentFirst (TPK-CLI-65)', () => {
  it('puts the format used last first and keeps the others in their order', () => {
    expect(recentFirst(formats, 'topik-2', (format) => format.id).map((format) => format.id)).toEqual(['topik-2', 'topik-1', 'eps'])
  })

  it('keeps the catalogue order for a new learner and for a format that is no longer open', () => {
    expect(recentFirst(formats, null, (format) => format.id)).toEqual(formats)
    expect(recentFirst(formats, 'gone', (format) => format.id)).toEqual(formats)
  })
})

describe('defaultFormat (TPK-CLI-65)', () => {
  it('takes the chosen format, else the one used last, else the first', () => {
    expect(defaultFormat(formats, 'eps', 'topik-2')?.id).toBe('eps')
    expect(defaultFormat(formats, null, 'topik-2')?.id).toBe('topik-2')
    expect(defaultFormat(formats, null, 'gone')?.id).toBe('topik-1')
    expect(defaultFormat([], null, null)).toBeNull()
  })
})
