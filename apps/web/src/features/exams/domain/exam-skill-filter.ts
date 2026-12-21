import type { Skill } from './exam-model'

interface WithSkills {
  sections: readonly { skill: Skill }[]
}

export interface SkillFilterOption {
  skill: Skill | null
  count: number
}

const covers = (exam: WithSkills, skill: Skill) => exam.sections.some((section) => section.skill === skill)

export function skillFilterOptions(exams: readonly WithSkills[], skills: readonly Skill[]): SkillFilterOption[] {
  if (skills.length < 2) return []
  return [{ skill: null, count: exams.length }, ...skills.map((skill) => ({ skill, count: exams.filter((exam) => covers(exam, skill)).length }))]
}

export function examsOfSkill<T extends WithSkills>(exams: readonly T[], skill: Skill | null): readonly T[] {
  return skill === null ? exams : exams.filter((exam) => covers(exam, skill))
}
