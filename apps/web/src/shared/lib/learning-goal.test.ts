import { describe, expect, it } from 'vitest'

import { draftFromProfile, isValidDisplayName, profileInput } from './learning-goal'

describe('isValidDisplayName', () => {
  it('takes 1 to 60 characters after trimming and no control characters', () => {
    expect(isValidDisplayName(' Lan ')).toBe(true)
    expect(isValidDisplayName('   ')).toBe(false)
    expect(isValidDisplayName('x'.repeat(60))).toBe(true)
    expect(isValidDisplayName('x'.repeat(61))).toBe(false)
    expect(isValidDisplayName('a\nb')).toBe(false)
  })
})

describe('profile draft', () => {
  it('sends a trimmed name, a numeric language and null for the empty choices', () => {
    expect(profileInput({ displayName: ' Lan ', nativeLanguageId: '2', learningGoal: 'exam' })).toEqual({ displayName: 'Lan', nativeLanguageId: 2, learningGoal: 'exam' })
    expect(profileInput({ displayName: 'Lan', nativeLanguageId: '', learningGoal: '' })).toEqual({ displayName: 'Lan', nativeLanguageId: null, learningGoal: null })
  })

  it('reads a stored profile, dropping a goal this app does not know', () => {
    expect(draftFromProfile({ displayName: null, nativeLanguageId: 2, learningGoal: 'exam' })).toEqual({ displayName: '', nativeLanguageId: '2', learningGoal: 'exam' })
    expect(draftFromProfile({ displayName: 'A', nativeLanguageId: null, learningGoal: 'fame' }).learningGoal).toBe('')
  })
})
