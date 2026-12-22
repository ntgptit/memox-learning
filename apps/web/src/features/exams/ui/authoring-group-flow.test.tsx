import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { useGroupFlow, type FlowDrafts, type FlowStep, type TemplateGroup } from '@/features/exam-authoring'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { GroupFlowDialog } from './authoring-group-flow'

const blank = (id: string, number: number, correct: number | null) => ({
  id, number, type: 'mcq' as const, prompt: '', stemBoxes: [], media: null, points: 4, options: ['가', '나', '다', '라'].map((body) => ({ body, media: null })), correct, accepted: [], explanation: '', tagIds: [],
})
const group: TemplateGroup = {
  id: 'g1', position: 1, firstNumber: 1, instruction: '※ [1～2] 다음을 듣고 알맞은 대답을 고르십시오.', example: null, body: '', transcript: '', media: null, audioStartMs: null,
  optionKind: 'text', optionColumns: 2, promptMode: 'hidden', sourceId: null, questions: [blank('q1', 1, 2), blank('q2', 2, null)],
  template: { label: '1～2', questionCount: 2, hasPassage: false, hasPassageImage: false, hasTranscript: false, questionContent: 'text' },
}

function Harness({ save, onComplete, onExit }: { save: (step: FlowStep, drafts: FlowDrafts) => Promise<boolean>; onComplete: () => void; onExit: () => void }) {
  const flow = useGroupFlow(group, save, onComplete, null)
  return <GroupFlowDialog flow={flow} skill="listening" space="system" mediaUrls={{}} onExit={onExit} />
}

describe('GroupFlowDialog (SCR-A-QUESTION-GROUP)', () => {
  it('opens on the first step still lacking something, holds the next one until it is complete, then saves and ends (ACT-A-QUESTION-GROUP-FLOW-NEXT)', async () => {
    const save = vi.fn().mockResolvedValue(true)
    const onComplete = vi.fn()
    renderWithIntl(<Harness save={save} onComplete={onComplete} onExit={vi.fn()} />)
    const dialog = await screen.findByRole('dialog', { name: 'Nhóm câu 1～2' })
    assertScreenContracts(document.body)
    expect(within(dialog).getByText('Bước 2/2 · Câu 2')).toBeInTheDocument()
    expect(within(dialog).getByText('Còn thiếu: Đáp án đúng')).toBeInTheDocument()
    const finish = within(dialog).getByRole('button', { name: 'Hoàn tất nhóm' })
    expect(finish).toBeDisabled()
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Lựa chọn 3 là đáp án đúng' }))
    await userEvent.click(finish)
    await waitFor(() => expect(onComplete).toHaveBeenCalled())
    expect(save).toHaveBeenCalledWith({ kind: 'question', index: 1 }, expect.objectContaining({ questions: [expect.objectContaining({ correct: 2 }), expect.objectContaining({ correct: 3 })] }))
  })

  it('goes back to a saved step, and shows the answer in the preview only when asked (ACT-A-QUESTION-GROUP-FLOW-BACK, -PREVIEW-SCOPE)', async () => {
    renderWithIntl(<Harness save={vi.fn().mockResolvedValue(true)} onComplete={vi.fn()} onExit={vi.fn()} />)
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Trước' }))
    expect(await within(dialog).findByText('Bước 1/2 · Câu 1')).toBeInTheDocument()
    expect(within(dialog).queryByText('Đáp án đúng')).toBeNull()
    await userEvent.click(within(dialog).getByRole('switch', { name: 'Hiện đáp án' }))
    expect(within(dialog).getByText('Đáp án đúng')).toBeInTheDocument()
  })

  it('asks before leaving, then leaves (ACT-A-QUESTION-GROUP-FLOW-EXIT)', async () => {
    const onExit = vi.fn()
    renderWithIntl(<Harness save={vi.fn()} onComplete={vi.fn()} onExit={onExit} />)
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thoát soạn nhóm' }))
    const ask = await screen.findByRole('alertdialog', { name: 'Thoát khỏi soạn nhóm?' })
    await userEvent.click(within(ask).getByRole('button', { name: 'Thoát, bỏ phần chưa lưu' }))
    expect(onExit).toHaveBeenCalled()
  })
})
