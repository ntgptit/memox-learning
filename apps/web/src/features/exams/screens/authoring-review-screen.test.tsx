import { act } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderWithIntl } from '../../../../tests/render'

import { AuthoringReviewScreen } from './authoring-review-screen'
import { AuthoringReviewView } from '../ui/authoring-review-view'

vi.mock('../ui/authoring-review-view', () => ({ AuthoringReviewView: vi.fn(() => null) }))
vi.mock('@/features/exam-authoring', () => ({ useExam: () => exam, useExamReview: () => review }))
vi.mock('@/shared/hooks/use-online-status', () => ({ useOnlineStatus: () => online }))
vi.mock('../hooks/use-media-urls', () => ({ useMediaUrls: () => ({}) }))
vi.mock('../ui/use-check-lines', () => ({ useCheckLines: (...args: unknown[]) => checks(...args) }))

const view = () => vi.mocked(AuthoringReviewView).mock.calls.at(-1)![0]

let online = true
const checks = vi.fn()
const items = [0, 1, 2].map((questionCount, position) => ({ position, questionCount, groupId: String(position) }))
const detail = { title: 'Sample', check: { items, ready: true, issues: [] }, versions: [{ id: 'v', version: 1 }] }
const media = { id: 'm', kind: 'image' }
const question = { ref: 'q', number: 5, options: [{ media }, { media: null }], media: null, correct: 1, explanation: 'why' }
const group = { ref: '1', skill: 'reading', format: null, media: null, questions: [question] }
const groups = [group, { ...group, ref: '2', skill: 'listening', format: { optionStyle: 'image' }, questions: [{ ...question, ref: 'b', number: 6, media }] }]
const exam = { state: { status: 'loading', exam: detail }, reload: vi.fn() }
const review = { state: { status: 'loading', review: { groups, version: null as null | { version: number } } }, reload: vi.fn() }
const change = vi.fn()
const show = (versionId: string | null) => <AuthoringReviewScreen examId="e" versionId={versionId} onVersionChange={change} back={{ to: '/exams' }} startAt={6} adminSite={versionId !== null} />

it('combines exam and version read failures and retries both', () => {
  const { rerender } = renderWithIntl(show(null))
  for (const status of ['loading', 'notFound', 'error']) {
    for (const which of [exam, review]) {
      exam.state.status = review.state.status = 'ready'
      which.state.status = status
      rerender(show(null))
      expect(view().status).toBe(status)
    }
  }
  view().onRetry()
  expect(exam.reload).toHaveBeenCalledOnce()
  expect(review.reload).toHaveBeenCalledOnce()
})

it('clamps navigation, labels draft groups and resets the selected question on version change', () => {
  exam.state.status = 'ready'
  review.state = { ...review.state, status: 'ready' }
  const { rerender } = renderWithIntl(show(null))
  expect(view()).toMatchObject({ index: 1, numbers: [5, 6], right: 1, explanation: 'why', versionBanner: null })
  expect(checks.mock.calls.at(-1)![1]).toHaveLength(3)
  act(() => view().onMove(1))
  expect(view().index).toBe(1)
  act(() => view().onMove(-1))
  expect(view().index).toBe(0)
  act(() => view().onVersionChange('v'))
  expect(change).toHaveBeenCalledWith('v')
  online = false
  review.state.review.version = { version: 1 }
  rerender(show('v'))
  expect(view().index).toBe(1)
  expect(view().mediaFailed).toBe(true)
  expect(view().versionBanner).toBeTruthy()
  expect(view().versions).toHaveLength(2)
})
