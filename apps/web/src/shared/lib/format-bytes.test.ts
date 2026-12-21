import { describe, expect, it } from 'vitest'

import { formatBytes } from './format-bytes'

describe('formatBytes', () => {
  it('rounds to whole KB below a MB, never under 1 KB', () => {
    expect(formatBytes(0)).toBe('1 KB')
    expect(formatBytes(500)).toBe('1 KB')
    expect(formatBytes(2048)).toBe('2 KB')
  })

  it('shows MB with one decimal from 1 MB', () => {
    expect(formatBytes(3 * 1024 * 1024 + 512 * 1024)).toBe('3.5 MB')
  })
})
