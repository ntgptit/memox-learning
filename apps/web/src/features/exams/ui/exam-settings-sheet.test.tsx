import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { StartDraft } from '../domain/start-settings'

import { ExamSettingsSheet } from './exam-settings-sheet'

const options = [
  { mode: 'mock' as const, skill: null, questions: 100, seconds: 7800, points: 200 },
  { mode: 'mock' as const, skill: 'reading' as const, questions: 50, seconds: 4200, points: 100 },
  { mode: 'practice' as const, skill: 'reading' as const, questions: 50, seconds: 4200, points: 100 },
]
const UNCHOSEN: StartDraft = { mode: null, skill: null, timed: false, autoSubmit: false, checkEach: false, strictAudio: false, autoAdvance: false }

function sheet(initial: StartDraft = UNCHOSEN, choices: typeof options = options) {
  const onStart = vi.fn()
  renderWithIntl(<ExamSettingsSheet open onOpenChange={vi.fn()} title="TOPIK II 96" options={choices} initial={initial} onStart={onStart} pending={false} error={null} />)
  return { onStart }
}

const start = () => screen.getByRole('button', { name: /^Bắt đầu/ })

describe('ExamSettingsSheet (SCR-C-EXAM-START)', () => {
  it('preselects no mode and keeps Start locked until the learner picks one (ST-C-EXAM-START-INCOMPLETE)', async () => {
    sheet()
    expect(await screen.findByText('Chọn chế độ để bắt đầu')).toBeInTheDocument()
    assertScreenContracts(screen.getByRole('dialog'))
    expect(start()).toBeDisabled()
    expect(screen.getByRole('button', { name: /^Phòng thi/ })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: /^Luyện tập/ })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByRole('switch', { name: 'Tính giờ như thi thật' })).not.toBeInTheDocument()
  })

  it('turns practice items on and off with switches, time up only when timed (ST-C-EXAM-START-TIMED-CHILD)', async () => {
    const { onStart } = sheet()
    await userEvent.click(screen.getByRole('button', { name: /^Luyện tập/ }))
    expect(screen.getByRole('switch', { name: 'Tính giờ như thi thật' })).not.toBeChecked()
    expect(screen.getByRole('switch', { name: 'Kiểm tra từng câu' })).not.toBeChecked()
    expect(screen.queryByRole('switch', { name: 'Hết giờ thì tự nộp' })).not.toBeInTheDocument()
    expect(start()).toHaveAccessibleName('Bắt đầu luyện tập · Không tính giờ')
    await userEvent.click(screen.getByRole('switch', { name: 'Tính giờ như thi thật' }))
    await userEvent.click(screen.getByRole('switch', { name: 'Hết giờ thì tự nộp' }))
    await userEvent.click(screen.getByRole('switch', { name: 'Kiểm tra từng câu' }))
    expect(start()).toHaveAccessibleName('Bắt đầu luyện tập · 70 phút')
    await userEvent.click(start())
    expect(onStart).toHaveBeenCalledWith(
      expect.objectContaining({ mode: 'practice', skill: 'reading', timed: true, autoSubmit: true, checkEach: true }),
      options[2],
    )
    await userEvent.click(screen.getByRole('switch', { name: 'Tính giờ như thi thật' }))
    expect(screen.queryByRole('switch', { name: 'Hết giờ thì tự nộp' })).not.toBeInTheDocument()
  })

  it('warns that the exam room clock never stops and starts the part chosen (ST-C-EXAM-START-MOCK-WARNING)', async () => {
    const { onStart } = sheet({ ...UNCHOSEN, mode: 'mock' })
    expect(await screen.findByText(/Đồng hồ chạy liên tục/)).toBeInTheDocument()
    expect(start()).toHaveAccessibleName('Bắt đầu · 130 phút, không dừng')
    await userEvent.click(screen.getByRole('radio', { name: /Đọc/ }))
    await userEvent.click(screen.getByRole('switch', { name: 'Nghe tối đa 2 lần' }))
    await userEvent.click(start())
    expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ mode: 'mock', skill: 'reading', strictAudio: true }), options[1])
  })

  it('states the questions, points and minutes of an exam of one part, where there is no part to choose (TPK-CLI-10)', async () => {
    const one = [
      { mode: 'mock' as const, skill: null, questions: 40, seconds: 3600, points: 100 },
      { mode: 'practice' as const, skill: 'reading' as const, questions: 40, seconds: 3600, points: 100 },
    ]
    sheet({ ...UNCHOSEN, mode: 'mock' }, one)
    expect(await screen.findByText('40 câu · 100 điểm · 60 phút')).toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  })

  it('states the points of every part to choose (TPK-CLI-10)', async () => {
    sheet({ ...UNCHOSEN, mode: 'mock' })
    expect(await screen.findByRole('radio', { name: /Đọc.*50 câu · 100 điểm · 70 phút/ })).toBeInTheDocument()
  })

  it('fills the last choices of the account', async () => {
    sheet({ ...UNCHOSEN, mode: 'practice', skill: 'reading', timed: false, checkEach: true })
    expect(await screen.findByRole('switch', { name: 'Kiểm tra từng câu' })).toBeChecked()
    expect(start()).toBeEnabled()
  })
})
