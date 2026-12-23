import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import type { MyRemediation } from '../data/exam-class-heatmap'

import { ExamHubRemediations } from './exam-hub-remediations'

const drill: MyRemediation = {
  id: 'r1',
  classId: 'c1',
  className: 'Lớp 2A',
  title: 'Ôn điểm yếu tuần 3',
  examId: 'e1',
  examTitle: 'TOPIK II 83',
  versionId: 'v1',
  questionRefs: ['q1', 'q2'],
  questions: [],
  dueAt: '2026-12-30T00:00:00Z',
  createdBy: 't1',
  createdAt: '2026-12-20T00:00:00Z',
}

describe('ExamHubRemediations', () => {
  it('opens each drill a teacher set as a sprint over its questions, with the class, the number of questions and the due day', async () => {
    const { container } = await renderWithRouter(<ExamHubRemediations items={[drill, { ...drill, id: 'r2', title: 'Ôn nghe', dueAt: null }]} />)
    const link = await screen.findByRole('link', { name: /Ôn điểm yếu tuần 3/ })
    const url = new URL(link.getAttribute('href') ?? '', 'http://x')
    expect(url.pathname).toBe('/exams/sprint')
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ versionId: 'v1', refs: 'q1,q2', examId: 'e1' })
    expect(link).toHaveTextContent('Lớp 2A · 2 câu hỏi · Hạn')
    expect(screen.getByRole('link', { name: /Ôn nghe/ })).not.toHaveTextContent('Hạn')
    expect(screen.getByRole('region', { name: 'Bài ôn tập từ giáo viên' })).toContainElement(link)
    expect(container.querySelector('[data-surface]')).toBeNull()
  })

  it('draws nothing without a drill', async () => {
    const { container } = await renderWithRouter(<ExamHubRemediations items={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})
