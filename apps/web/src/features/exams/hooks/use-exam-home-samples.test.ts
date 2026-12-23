import { describe, expect, it, vi } from 'vitest'

import type { ExamFormat, PublishedExam } from '../data/exam-catalogue'
import { readExamSamples } from './use-exam-home-samples'

const format = (id: string, examCount: number) => ({ id, examCount }) as ExamFormat
const exam = (examId: string) => ({ examId, title: examId.toUpperCase(), questionCount: 50, sections: [{ skill: 'reading' }] }) as unknown as PublishedExam

describe('readExamSamples', () => {
  it('takes up to four exams over the formats, skipping a format with none and reading no more than it needs', async () => {
    const listPublished = vi.fn((id: string) => Promise.resolve(id === 'a' ? [exam('a1')] : id === 'c' ? [exam('c1'), exam('c2')] : [exam('d1'), exam('d2')]))
    const samples = await readExamSamples({ listFormats: () => Promise.resolve([format('a', 1), format('b', 0), format('c', 2), format('d', 4), format('e', 2)]), listPublished })
    expect(samples.map((sample) => sample.examId)).toEqual(['a1', 'c1', 'c2', 'd1'])
    expect(samples[0]?.skills).toEqual(['reading'])
    expect(listPublished.mock.calls.map(([id]) => id)).toEqual(['a', 'c', 'd'])
  })

  it('starts with the format used last, so a learner of TOPIK II is not offered only TOPIK I (TPK-CLI-65)', async () => {
    const listPublished = vi.fn((id: string) => Promise.resolve([1, 2, 3].map((n) => exam(`${id}${n}`))))
    const samples = await readExamSamples({ listFormats: () => Promise.resolve([format('a', 3), format('b', 3)]), listPublished, readRecentFormat: () => Promise.resolve('b') })
    expect(samples.map((sample) => sample.examId)).toEqual(['b1', 'b2', 'b3', 'a1'])
  })

  it('says whether the learner has an attempt on each exam, closed or running', async () => {
    const listPublished = () => Promise.resolve([{ ...exam('x1'), myAttempts: 0, myOpenAttempts: 0 }, { ...exam('x2'), myAttempts: 0, myOpenAttempts: 1 }] as PublishedExam[])
    const samples = await readExamSamples({ listFormats: () => Promise.resolve([format('a', 2)]), listPublished })
    expect(samples.map((sample) => [sample.examId, sample.taken])).toEqual([['x1', false], ['x2', true]])
  })
})
