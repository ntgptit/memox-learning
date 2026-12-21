import { describe, expect, it } from 'vitest'

import { examsOfSkill, skillFilterOptions } from './exam-skill-filter'

const exam = (id: string, skills: ('listening' | 'reading')[]) => ({ examId: id, sections: skills.map((skill) => ({ skill })) })
const exams = [exam('r1', ['reading']), exam('l1', ['listening']), exam('both', ['listening', 'reading']), exam('r2', ['reading'])]

describe('skill filter', () => {
  it('counts every exam under "all" and each exam under every skill it covers, in the format order', () => {
    expect(skillFilterOptions(exams, ['listening', 'reading'])).toEqual([
      { skill: null, count: 4 },
      { skill: 'listening', count: 2 },
      { skill: 'reading', count: 3 },
    ])
  })

  it('offers no filter for a format of one skill', () => {
    expect(skillFilterOptions([exam('r1', ['reading'])], ['reading'])).toEqual([])
  })

  it('keeps every exam for "all" and the exams that cover the chosen skill otherwise', () => {
    expect(examsOfSkill(exams, null).map((item) => item.examId)).toEqual(['r1', 'l1', 'both', 'r2'])
    expect(examsOfSkill(exams, 'listening').map((item) => item.examId)).toEqual(['l1', 'both'])
  })
})
