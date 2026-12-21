import { describe, expect, it } from 'vitest'

import { audioModeFor, editionsOf, frameFor, levelsOf, matchFilesByFirstQuestion, nameForNewTemplate, skillsOf, structureChanged, unmatched, withoutFile, type ManagedTemplate, type TemplateFrame } from './exam-templates'

const frame = (levelCode: string, skill: 'listening' | 'reading', edition: string | null = null): TemplateFrame => ({
  blueprintId: `${levelCode}-${skill}${edition === null ? '' : `-${edition}`}`, edition, typeCode: 'topik', typeName: 'TOPIK', levelCode, levelName: levelCode.toUpperCase(), delivery: 'pbt', skill, questionCount: 50, durationSeconds: 3600, maxScore: 100, groupCount: 19,
})
const frames = [frame('i', 'listening'), frame('ii', 'listening'), frame('ii', 'reading')]

describe('frames', () => {
  it('lists each level once and the skills a level offers', () => {
    expect(levelsOf(frames)).toEqual([{ code: 'i', name: 'I' }, { code: 'ii', name: 'II' }])
    expect(skillsOf(frames, 'i')).toEqual(['listening'])
    expect(skillsOf(frames, 'ii')).toEqual(['listening', 'reading'])
  })
  it('falls back to the first frame of the level when its skill is not offered', () => {
    expect(frameFor(frames, 'i', 'reading')?.blueprintId).toBe('i-listening')
    expect(frameFor(frames, 'ii', 'reading')?.blueprintId).toBe('ii-reading')
    expect(frameFor(frames, 'x', 'reading')).toBeUndefined()
  })
  it('offers the editions of a skill, newest first, and takes the newest until another is chosen', () => {
    const editions = [frame('ii', 'listening', '83–'), frame('ii', 'listening', '35–64'), frame('ii', 'reading', '83–')]
    expect(skillsOf(editions, 'ii')).toEqual(['listening', 'reading'])
    expect(editionsOf(editions, 'ii', 'listening')).toEqual(['83–', '35–64'])
    expect(editionsOf(editions, 'ii', 'reading')).toEqual([])
    expect(frameFor(editions, 'ii', 'listening')?.blueprintId).toBe('ii-listening-83–')
    expect(frameFor(editions, 'ii', 'listening', '35–64')?.blueprintId).toBe('ii-listening-35–64')
    expect(frameFor(editions, 'ii', 'reading', '35–64')?.blueprintId).toBe('ii-reading-83–')
  })
})

describe('audio', () => {
  it('lets the number of files decide the way the audio comes', () => {
    expect(audioModeFor('reading', 3)).toBeNull()
    expect(audioModeFor('listening', 0)).toBe('single')
    expect(audioModeFor('listening', 1)).toBe('single')
    expect(audioModeFor('listening', 2)).toBe('per_group')
  })
  it('shifts the match when a file is removed and says which groups have none', () => {
    expect(withoutFile({ '1~3': 0, '4': 1, '5~6': 2 }, 1)).toEqual({ '1~3': 0, '5~6': 1 })
    expect(unmatched(['1~3', '4', '5~6'], { '1~3': 0 }, 2)).toEqual(['4', '5~6'])
    expect(unmatched(['1~3', '4'], {}, 1)).toEqual([])
  })
})

describe('template changes', () => {
  const template = { questionCount: 2, hasPassage: false, questionContent: 'text' } as ManagedTemplate
  it('sees a structure change but not a label change', () => {
    expect(structureChanged(template, { label: 'x', questionCount: 2, hasPassage: false, questionContent: 'text' })).toBe(false)
    expect(structureChanged(template, { label: 'x', questionCount: 3, hasPassage: false, questionContent: 'text' })).toBe(true)
    expect(structureChanged(template, { label: 'x', questionCount: 2, hasPassage: true, questionContent: 'text' })).toBe(true)
  })
  it('wants a new name no other group has', () => {
    expect(nameForNewTemplate('  13~16 ', ['13~15'])).toBe('13~16')
    expect(nameForNewTemplate('13~15', ['13~15'])).toBeNull()
    expect(nameForNewTemplate('', [])).toBeNull()
  })
})

describe('matching files to template groups', () => {
  const groups = [{ id: 'a', label: '1~3', firstQuestion: 1, questionCount: 3 }, { id: 'b', label: '4', firstQuestion: 4, questionCount: 1 }]
  it('matches by the first number in the name and keeps what is matched', () => {
    const first = matchFilesByFirstQuestion(groups, {}, ['1.mp3', 'cuoi.mp3'], 0)
    expect(first).toEqual({ '1~3': 0 })
    expect(matchFilesByFirstQuestion(groups, first, ['nhom 4.mp3', '1 (lại).mp3'], 2)).toEqual({ '1~3': 0, '4': 2 })
  })
})
