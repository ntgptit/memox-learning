import { describe, expect, it } from 'vitest'

import { isInvitableEmail } from './invite-email'

describe('isInvitableEmail', () => {
  it('takes a plausible address, trimmed, and refuses the rest', () => {
    expect(isInvitableEmail(' new@example.com ')).toBe(true)
    for (const bad of ['', 'no-at', 'a@b', 'a b@c.d', 'a@@c.d', 'a@.com', `${'x'.repeat(250)}@e.com`]) expect(isInvitableEmail(bad)).toBe(false)
  })
})
