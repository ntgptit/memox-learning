import { describe, expect, it } from 'vitest'

import { greetingKind, greetingName } from './home-greeting'

describe('home greeting', () => {
  it('follows the hour', () => {
    expect([0, 4, 5, 11, 12, 17, 18, 23].map(greetingKind)).toEqual(['night', 'night', 'morning', 'morning', 'afternoon', 'afternoon', 'evening', 'evening'])
  })

  it('prefers the display name and never shows a whole e-mail address', () => {
    expect(greetingName(' Maya ', 'maya@example.com')).toBe('Maya')
    expect(greetingName(null, 'maya.chen@example.com')).toBe('maya.chen')
    expect(greetingName('', '')).toBeNull()
    expect(greetingName(undefined, undefined)).toBeNull()
  })
})
