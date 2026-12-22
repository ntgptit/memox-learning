import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { EditorBlock } from '../domain/story-editor-blocks'

import { ChapterBlockEditor, type ChapterBlockEditorProps } from './chapter-block-editor'

const BLOCKS: EditorBlock[] = [
  { id: 'b1', kind: 'divider' },
  { id: 'b2', kind: 'divider' },
]

function renderEditor(onRemove: (blockId: string) => void, { blocks = BLOCKS, onRetype = vi.fn() }: { blocks?: EditorBlock[]; onRetype?: (blockId: string, kind: string) => void } = {}) {
  const props: ChapterBlockEditorProps = {
    blocks,
    lang: 'ko',
    problemOf: () => null,
    imageUrls: {},
    image: { blockId: null, uploading: false, sent: 0, failure: null, onFile: vi.fn() },
    onAdd: vi.fn(),
    onUpdate: vi.fn(),
    onRetype,
    onMove: vi.fn(),
    onRemove,
    isLearnable: false,
    language: null,
    onAddTerm: vi.fn(),
    onEditTerm: vi.fn(),
    onConfirmTerm: vi.fn(),
    onRemoveTerm: vi.fn(),
    deckMatchesOf: () => ({ matches: [], isStale: false }),
    busy: false,
    onToggleMatch: vi.fn(),
  }
  return renderWithIntl(<ChapterBlockEditor {...props} />)
}

describe('ChapterBlockEditor (SCR-A-STORY-CHAPTER-REMOVE-BLOCK)', () => {
  it('asks again before removing a block; cancel keeps it (ST-A-STORY-CHAPTER-REMOVE-BLOCK-OPEN)', async () => {
    const onRemove = vi.fn()
    const { container } = renderEditor(onRemove)
    assertScreenContracts(container)
    await userEvent.click(screen.getByRole('button', { name: 'Bỏ khối 2' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Bỏ khối 2?' })
    assertScreenContracts(dialog)
    expect(dialog).toHaveTextContent('Nội dung, bản dịch và từ đánh dấu của khối này bị xoá khi bạn lưu chương.')
    expect(onRemove).not.toHaveBeenCalled()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Huỷ' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(onRemove).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Bỏ khối 2' })).toBeInTheDocument()
  })

  it('removes the block it was asked about once confirmed (ACT-A-STORY-CHAPTER-REMOVE-BLOCK-CONFIRM)', async () => {
    const onRemove = vi.fn()
    renderEditor(onRemove)
    await userEvent.click(screen.getByRole('button', { name: 'Bỏ khối 2' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Bỏ khối 2?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Bỏ khối' }))
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onRemove).toHaveBeenCalledWith('b2')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })
})

describe('ChapterBlockEditor (SCR-A-STORY-CHAPTER-RETYPE-BLOCK)', () => {
  const PICTURE: EditorBlock[] = [{ id: 'p1', kind: 'image', assetId: null, caption: 'Ga Gangneung lúc nửa đêm' }]
  const pick = async (number: number, kind: string) => {
    await userEvent.click(screen.getByRole('combobox', { name: `Loại khối ${number}` }))
    await userEvent.click(await screen.findByRole('option', { name: kind }))
  }

  it('asks before a kind change drops what the block holds; cancel keeps the kind (ST-A-STORY-CHAPTER-RETYPE-BLOCK-OPEN)', async () => {
    const onRetype = vi.fn()
    renderEditor(vi.fn(), { blocks: PICTURE, onRetype })
    await pick(1, 'Ngăn cách')
    const dialog = await screen.findByRole('alertdialog', { name: 'Đổi khối 1 thành Ngăn cách?' })
    assertScreenContracts(dialog)
    expect(dialog).toHaveTextContent('Ảnh và chú thích của khối này bị xoá khi bạn lưu chương.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Huỷ' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(onRetype).not.toHaveBeenCalled()
    const select = screen.getByRole('combobox', { name: 'Loại khối 1' })
    expect(select).toHaveTextContent('Ảnh')
    await waitFor(() => expect(select).toHaveFocus())
  })

  it('changes the kind once when confirmed (ACT-A-STORY-CHAPTER-RETYPE-BLOCK-CONFIRM)', async () => {
    const onRetype = vi.fn()
    renderEditor(vi.fn(), { blocks: PICTURE, onRetype })
    await pick(1, 'Ngăn cách')
    await userEvent.click(within(await screen.findByRole('alertdialog', { name: 'Đổi khối 1 thành Ngăn cách?' })).getByRole('button', { name: 'Đổi loại' }))
    expect(onRetype).toHaveBeenCalledTimes(1)
    expect(onRetype).toHaveBeenCalledWith('p1', 'divider')
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Loại khối 1' })).toHaveFocus())
  })

  it('changes a kind at once when nothing would be lost', async () => {
    const onRetype = vi.fn()
    renderEditor(vi.fn(), { onRetype })
    await pick(1, 'Đoạn văn')
    expect(onRetype).toHaveBeenCalledWith('b1', 'text')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })
})
