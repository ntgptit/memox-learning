import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import type { AssignmentResults } from '../data/assignment-rpc'

import { AssignmentResultsScreen } from './assignment-results-screen'

const rpc = vi.hoisted(() => ({
  listAssignmentResults: vi.fn(),
  getClass: vi.fn(),
  listClassMembers: vi.fn(),
}))

const client = vi.hoisted(() => ({}))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('../data/assignment-rpc', async (original) => ({
  ...(await original<typeof import('../data/assignment-rpc')>()),
  listAssignmentResults: rpc.listAssignmentResults,
}))
vi.mock('../data/class-rpc', async (original) => ({
  ...(await original<typeof import('../data/class-rpc')>()),
  getClass: rpc.getClass,
  listClassMembers: rpc.listClassMembers,
}))

const SAMPLE_RESULTS: AssignmentResults = {
  assignment: {
    id: 'a1',
    classId: 'c1',
    versionId: 'v1',
    examId: 'e1',
    examTitle: 'Đề luyện tập 05, phần Đọc',
    mode: 'practice',
    scope: 'class',
    targetUserIds: [],
    opensAt: null,
    dueAt: '2026-12-20T14:00:00Z',
    maxAttempts: 2,
    gradingPolicy: 'highest',
    gradingPolicyChangedAt: null,
    createdAt: '2026-12-01T00:00:00Z',
    revokedAt: null,
    versionUnpublishedAt: null,
    status: 'open',
    assignedCount: 2,
    doneCount: 1,
    pendingCount: 1,
  },
  learners: [
    {
      userId: 'u1',
      displayName: 'Hà Linh',
      inClass: true,
      status: 'done',
      score: { attemptId: 'att-1', totalScore: 36, maxScore: 40, level: null, skill: null, late: false },
      countedCount: 1,
      pendingCount: 1,
      attempts: [
        {
          id: 'att-1',
          outcome: 'counted',
          note: null,
          status: 'submitted',
          skill: null,
          receivedAt: '2026-12-09T10:00:00Z',
          submittedAt: '2026-12-09T10:00:00Z',
          late: false,
          totalScore: 36,
          maxScore: 40,
          level: null,
        },
        {
          id: 'att-2',
          outcome: 'pending_verification',
          note: 'left_class',
          status: 'submitted',
          skill: null,
          receivedAt: '2026-12-09T12:00:00Z',
          submittedAt: '2026-12-09T12:00:00Z',
          late: false,
          totalScore: 39,
          maxScore: 40,
          level: null,
        },
      ],
    },
    {
      userId: 'u2',
      displayName: 'Quang',
      inClass: true,
      status: 'not_started',
      score: null,
      countedCount: 0,
      pendingCount: 0,
      attempts: [],
    },
  ],
}

beforeEach(() => {
  vi.resetAllMocks()
  rpc.listAssignmentResults.mockResolvedValue(SAMPLE_RESULTS)
  rpc.getClass.mockResolvedValue({
    id: 'c1',
    name: 'Lớp Sơ cấp 2A',
    joinCode: 'K7Q2M9XA',
    joinCodeEnabled: true,
    archivedAt: null,
    createdAt: '2026-10-01T00:00:00Z',
    studentCount: 2,
    showStudentList: true,
    canManage: true,
    orgId: null,
    orgName: null,
    illustrationKey: null,
  })
  rpc.listClassMembers.mockResolvedValue([])
})

describe('AssignmentResultsScreen', () => {
  it('counts, filters and reviews a learner with an existing score (status done) when pendingCount > 0', async () => {
    await renderWithRouter(<AssignmentResultsScreen classId="c1" assignmentId="a1" />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Đề luyện tập 05, phần Đọc' })).toBeInTheDocument()
    const stats = screen.getByRole('region', { name: 'Tổng quan bài giao' })
    expect(within(stats).getByText('50%')).toBeInTheDocument()
    const pendingFilter = screen.getByRole('button', { name: 'Chờ duyệt, 1' })
    await userEvent.click(pendingFilter)
    expect(screen.getByText('Hà Linh')).toBeInTheDocument()
    expect(screen.queryByText('Quang')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Duyệt lượt của Hà Linh' }))
    expect(await screen.findByRole('heading', { name: 'Duyệt lượt của Hà Linh' })).toBeInTheDocument()
    expect(screen.getByText('39 / 40')).toBeInTheDocument()
  })
})
