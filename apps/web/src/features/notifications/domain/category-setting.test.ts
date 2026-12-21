import { describe, expect, it } from 'vitest'

import { isCategoryEnabled, isNotificationDelivered, MANDATORY_NOTIFICATION_KINDS, settingCategories, withCategory } from './category-setting'

describe('settingCategories', () => {
  it('lists the five groups of every account, and admin only for staff', () => {
    expect(settingCategories(false)).toEqual(['class', 'org', 'exam', 'wallet', 'study', 'story'])
    expect(settingCategories(true)).toEqual(['class', 'org', 'exam', 'wallet', 'study', 'admin', 'story'])
  })

  it('does not offer the support group: its only kind cannot be switched off', () => {
    expect(settingCategories(true)).not.toContain('support')
    expect(isNotificationDelivered({ support: false }, 'support.reply', 'support')).toBe(true)
  })
})

describe('isCategoryEnabled', () => {
  it('is on unless the group has an explicit false', () => {
    expect(isCategoryEnabled({}, 'class')).toBe(true)
    expect(isCategoryEnabled({ class: false }, 'class')).toBe(false)
    expect(isCategoryEnabled({ class: false }, 'org')).toBe(true)
    expect(isCategoryEnabled({ class: true }, 'class')).toBe(true)
  })
})

describe('withCategory', () => {
  it('records only what is switched off, and turning a group back on removes its entry', () => {
    const off = withCategory({}, 'class', false)
    expect(off).toEqual({ class: false })
    expect(withCategory(off, 'class', true)).toEqual({})
    expect(withCategory(off, 'org', false)).toEqual({ class: false, org: false })
  })

  it('keeps groups this app does not know, and does not change the setting it was given', () => {
    const setting = Object.freeze({ future: false, class: false })
    expect(withCategory(setting, 'class', true)).toEqual({ future: false })
    expect(setting).toEqual({ future: false, class: false })
  })
})

describe('isNotificationDelivered', () => {
  it('follows the group switch for ordinary kinds', () => {
    expect(isNotificationDelivered({ class: false }, 'class.assignment_new', 'class')).toBe(false)
    expect(isNotificationDelivered({}, 'class.assignment_new', 'class')).toBe(true)
  })

  it('always delivers the kinds that cannot be switched off', () => {
    for (const kind of MANDATORY_NOTIFICATION_KINDS) {
      expect(isNotificationDelivered({ class: false, org: false, exam: false, wallet: false }, kind, kind.split('.')[0] ?? '')).toBe(true)
    }
  })
})
