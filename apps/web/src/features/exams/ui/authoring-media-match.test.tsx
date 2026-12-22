import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { ImageSlot } from '@/features/exam-authoring'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { MediaMatchDialog, type MediaMatchDialogProps } from './authoring-media-match'

vi.mock('@/features/media', () => ({ useSingleMediaUpload: () => ({ uploading: false, sent: 0, failure: null, upload: vi.fn(), cancel: vi.fn() }) }))

const picture = (id: string, name: string) => ({ id, name, kind: 'image' as const, status: 'draft' as const })
const slot = (number: number, current: ImageSlot['current'] = null): ImageSlot => ({ key: `q${number}`, groupId: 'g1', questionId: `q${number}`, questionNumber: number, option: null, current })

function props(overrides: Partial<MediaMatchDialogProps> = {}, images: Partial<MediaMatchDialogProps['images']> = {}): MediaMatchDialogProps {
  return {
    skill: 'reading',
    space: 'system',
    images: {
      slots: [slot(1, picture('old', 'cu.png')), slot(2), slot(3)],
      files: [picture('a', '1.png'), picture('b', '2.png'), picture('c', 'ghi-chu.png')],
      previews: ['blob:1', 'blob:2', 'blob:3'],
      matching: { bySlot: { q1: 0, q2: 1 }, unmatched: [2] },
      summary: { matched: 2, empty: 1, unmatched: 1 },
      onAssign: vi.fn(),
      progress: null,
      failure: null,
      onPick: vi.fn(),
      onRemove: vi.fn(),
      ...images,
    },
    audio: null,
    pending: 2,
    replaces: 1,
    busy: false,
    onApply: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  }
}

describe('MediaMatchDialog (SCR-A-IMAGE-MATCH)', () => {
  it('sums up the matching: places with a new picture, places left empty, pictures not matched (ST-A-IMAGE-MATCH-MATCHED)', () => {
    renderWithIntl(<MediaMatchDialog {...props()} />)
    assertScreenContracts(document.body)
    const summary = screen.getByRole('status', { name: '' })
    expect(summary).toHaveTextContent('2/3 ô có ảnh mới')
    expect(summary).toHaveTextContent('Còn 1 ô trống')
    expect(summary).toHaveTextContent('1 ảnh chưa ghép')
  })

  it('says all is matched when nothing is left (ST-A-IMAGE-MATCH-MATCHED)', () => {
    renderWithIntl(<MediaMatchDialog {...props({}, { slots: [slot(1), slot(2)], files: [picture('a', '1.png'), picture('b', '2.png')], previews: ['blob:1', 'blob:2'], matching: { bySlot: { q1: 0, q2: 1 }, unmatched: [] }, summary: { matched: 2, empty: 0, unmatched: 0 } })} />)
    expect(screen.getByText('Đủ cả')).toBeInTheDocument()
  })

  it('opens a sheet of the uploaded pictures from a place; a tap matches one, or the place is cleared (ST-A-IMAGE-MATCH-PICK)', async () => {
    const user = userEvent.setup()
    const shown = props()
    renderWithIntl(<MediaMatchDialog {...shown} />)
    await user.click(screen.getByRole('button', { name: 'Chọn ảnh cho Câu 3' }))
    const sheet = await screen.findByRole('dialog', { name: 'Câu 3' })
    expect(within(sheet).getByText('Chạm vào ảnh để ghép.')).toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'ghi-chu.png' }))
    expect(shown.images.onAssign).toHaveBeenCalledWith('q3', 2)
    await user.click(screen.getByRole('button', { name: 'Chọn ảnh cho Câu 1' }))
    await user.click(within(await screen.findByRole('dialog', { name: 'Câu 1' })).getByRole('button', { name: 'Bỏ ảnh của ô này' }))
    expect(shown.images.onAssign).toHaveBeenLastCalledWith('q1', null)
  })

  it('keeps uploaded files when cancelling the exit and closes only after confirmation', async () => {
    const user = userEvent.setup()
    const shown = props()
    renderWithIntl(<MediaMatchDialog {...shown} />)
    const exit = screen.getByRole('button', { name: 'Thoát ghép media' })
    await user.click(exit)
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Huỷ' }))
    expect(shown.onClose).not.toHaveBeenCalled()
    await user.click(exit)
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Thoát, không áp' }))
    expect(shown.onClose).toHaveBeenCalledOnce()
  })

  it('says how many places that have a picture will be replaced (ST-A-IMAGE-MATCH-REPLACES)', () => {
    renderWithIntl(<MediaMatchDialog {...props()} />)
    expect(screen.getByText('1 ô đang có ảnh sẽ được thay.')).toBeInTheDocument()
  })

  it('says the old way of the audio is dropped when the switch differs from the exam (ST-A-IMAGE-MATCH-MODE-CHANGE)', () => {
    const audio: NonNullable<MediaMatchDialogProps['audio']> = {
      mode: 'per_group', modeChanged: true, onModeChange: vi.fn(), singleFile: null, onSingleFile: vi.fn(), slots: [], files: [], matching: { bySlot: {}, unmatched: [] },
      onAssign: vi.fn(), startOf: () => '', onStart: vi.fn(), invalidStarts: [], progress: null, failure: null, onPick: vi.fn(), onRemove: vi.fn(),
    }
    renderWithIntl(<MediaMatchDialog {...props({ skill: 'listening', audio })} />)
    expect(screen.getByText('Đổi cách đưa âm thanh: cách cũ được bỏ khi áp.')).toBeInTheDocument()
  })
})
