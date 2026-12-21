import { describe, expect, it } from 'vitest'

import { mediaFailureMessage } from './media-failure'

describe('mediaFailureMessage', () => {
  it('names a full quota apart from the other refusals', () => {
    expect(mediaFailureMessage('53100')).toBe('admin.media.failed.quota')
    expect(mediaFailureMessage('23514')).toBe('admin.media.failed.rule')
    expect(mediaFailureMessage('rejected')).toBe('admin.media.failed.rejected')
    expect(mediaFailureMessage(null)).toBe('admin.content.failed')
  })
})
