export interface FilterableExam {
  title: string
  myOpenAttempts: number
  myAttempts: number
}

export type ExamListSort = 'newest' | 'oldest' | 'name' | 'progress'
export type ExamStatusFilter = 'all' | 'inProgress' | 'unstarted' | 'done'

function editionNumber(title: string): number {
  const korean = title.match(/제?\s*(\d+)\s*회/)
  if (korean !== null) return Number(korean[1])
  const numbers = title.match(/\d+/g)
  if (numbers === null || numbers.length === 0) return -1
  return Math.max(...numbers.map(Number))
}

function statusRank(exam: FilterableExam): number {
  if (exam.myOpenAttempts > 0) return 0
  if (exam.myAttempts === 0) return 1
  return 2
}

function matchesStatus(exam: FilterableExam, status: ExamStatusFilter): boolean {
  if (status === 'all') return true
  if (status === 'inProgress') return exam.myOpenAttempts > 0
  if (status === 'unstarted') return exam.myOpenAttempts === 0 && exam.myAttempts === 0
  return exam.myAttempts > 0
}

export function filterAndSortExams<T extends FilterableExam>(exams: readonly T[], query: string, statusFilter: ExamStatusFilter, sort: ExamListSort, locale: string): T[] {
  const needle = query.trim().toLocaleLowerCase()
  return exams
    .filter((exam) => matchesStatus(exam, statusFilter) && (needle === '' || exam.title.toLocaleLowerCase().includes(needle)))
    .map((exam, index) => ({ exam, index, edition: editionNumber(exam.title) }))
    .sort((a, b) => {
      if (sort === 'newest') return b.edition - a.edition || a.index - b.index
      if (sort === 'oldest') return a.edition - b.edition || a.index - b.index
      if (sort === 'progress') return statusRank(a.exam) - statusRank(b.exam) || b.edition - a.edition || a.index - b.index
      return a.exam.title.localeCompare(b.exam.title, locale, { numeric: true }) || a.index - b.index
    })
    .map(({ exam }) => exam)
}
