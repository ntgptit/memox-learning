import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'

import { MyClassesHubStage, MyClassesHubStageSkeleton } from './my-classes-hub-stage'
import type { MyAssignmentRow } from './my-classes-types'

const today = new Date()
today.setHours(21, 0, 0, 0)
const todo: MyAssignmentRow = {
  id: 'a1',
  examId: 'e1',
  title: 'Đề luyện tập 05, phần Đọc',
  className: 'Lớp Sơ cấp 2A',
  teacher: 'cô Lan',
  mode: 'practice',
  attemptsLeft: 2,
  kind: 'todo',
  due: { kind: 'today', at: today.toISOString() },
  tileAt: today.toISOString(),
}

describe('MyClassesHubStage (S34, SCR-C-MY-CLASSES)', () => {
  it('holds the assignment to do first: its class, its due chip, the count to do and the only filled button (ST-C-MY-CLASSES-LOADED, ACT-C-MY-CLASSES-DO-ASSIGNMENT)', async () => {
    const { container } = await renderWithRouter(<MyClassesHubStage stage={{ kind: 'todo', row: todo, todoCount: 2 }} />)
    const band = container.querySelector('[data-part="band"]')
    expect(band).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'bg-stage-class', 'rounded-4xl')
    expect(screen.getByText('Bài cần làm trước')).toHaveClass('rounded-full', 'bg-card')
    expect(screen.getByRole('heading', { level: 2, name: 'Đề luyện tập 05, phần Đọc' })).toBeInTheDocument()
    expect(container.querySelector('[data-part="band/meta"]')).toHaveTextContent('Lớp Sơ cấp 2A, cô Lan. Luyện tập, còn 2 lượt. 2 bài cần làm')
    expect(screen.getByText('Hạn 21:00 hôm nay')).toBeInTheDocument()
    expect(container.querySelector('[data-part="band/score/b"]')).toHaveTextContent('2')
    expect(container.querySelector('[data-part="band/score/b"]')).toHaveClass('type-score')
    expect(container.querySelector('[data-part="band/score/u"]')).toHaveTextContent('bài cần làm')
    expect(container.querySelector('[data-part="band/score"]')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByText('2 bài cần làm')).toHaveClass('sr-only')
    const primary = screen.getByRole('link', { name: 'Làm bài' })
    expect(primary).toHaveAttribute('href', '/exams/e1?assignment=a1')
    expect(primary).toHaveAttribute('data-primary-action')
    expect(primary).toHaveClass('bg-primary')
    expect(container.querySelectorAll('[data-primary-action]')).toHaveLength(1)
  })

  it('draws the due date as a calendar leaf that is decoration only and leaves at the largest text size', async () => {
    const { container } = await renderWithRouter(<MyClassesHubStage stage={{ kind: 'todo', row: todo, todoCount: 1 }} />)
    const leaf = container.querySelector('[data-part="band/scl"]')
    expect(leaf).toHaveAttribute('aria-hidden', 'true')
    expect(leaf).toHaveClass('self-center', 'large-type:hidden')
    expect(leaf).toHaveTextContent(String(today.getDate()))
    expect(leaf).toHaveTextContent(`Th${today.getMonth() + 1}`)
  })

  it('says the assignment has no due date on the leaf instead of a day', async () => {
    const { container } = await renderWithRouter(<MyClassesHubStage stage={{ kind: 'todo', row: { ...todo, due: { kind: 'none' }, tileAt: null }, todoCount: 1 }} />)
    expect(container.querySelector('[data-part="band/scl"]')).toHaveTextContent('Không hạn')
  })

  it('says nothing is left to do, without a figure, a leaf or a button (ST-C-MY-CLASSES-CLEAR)', async () => {
    const { container } = await renderWithRouter(<MyClassesHubStage stage={{ kind: 'clear' }} />)
    expect(container.querySelector('[data-part="band"]')).toHaveClass('bg-stage-class')
    expect(screen.getByRole('heading', { level: 2, name: 'Không còn bài nào cần làm' })).toBeInTheDocument()
    expect(screen.getByText('Bài giáo viên giao sẽ hiện ở đây.')).toBeInTheDocument()
    expect(container.querySelector('[data-part="band/score"]')).toBeNull()
    expect(container.querySelector('[data-part="band/scl"]')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows the skeleton of the block while reading (ST-C-MY-CLASSES-LOADING)', async () => {
    const { container } = await renderWithRouter(<MyClassesHubStageSkeleton />)
    const busy = screen.getByRole('status', { name: 'Đang tải…' })
    expect(busy).toHaveAttribute('aria-busy', 'true')
    expect(container.querySelector('[data-part="band"]')).toHaveClass('bg-stage-class')
  })
})
