export interface ExamReviewSearch {
  version?: string
  q?: number
}

export function validateExamReviewSearch(search: Record<string, unknown>): ExamReviewSearch {
  const version = typeof search['version'] === 'string' && search['version'] !== '' ? search['version'] : undefined
  const q = typeof search['q'] === 'number' && Number.isInteger(search['q']) && search['q'] > 0 ? search['q'] : undefined
  return { ...(version === undefined ? {} : { version }), ...(q === undefined ? {} : { q }) }
}

export function withReviewVersion(search: ExamReviewSearch, versionId: string | null): ExamReviewSearch {
  return { ...(versionId === null ? {} : { version: versionId }), ...(search.q === undefined ? {} : { q: search.q }) }
}
