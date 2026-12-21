import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { MediaField } from './authoring-media-field'

const upload = vi.hoisted(() => ({ state: { uploading: false, sent: 0, failure: null as string | null }, onUploaded: null as null | ((ref: unknown) => void) }))
vi.mock('@/features/media', () => ({
  useSingleMediaUpload: (_space: string, kind: string, onUploaded: (ref: unknown) => void) => {
    upload.onUploaded = onUploaded
    return { ...upload.state, upload: (file: File) => onUploaded({ id: 'm9', name: file.name, kind, status: 'draft' }), cancel: vi.fn() }
  },
}))

describe('MediaField (ACT-C-TEACH-QUESTION-GROUP-MEDIA, ACT-C-TEACH-QUESTION-MEDIA)', () => {
  it('uploads a chosen file and hands its draft reference on', async () => {
    const onChange = vi.fn()
    renderWithIntl(<MediaField id="g-media" label="Âm thanh của nhóm" kind="audio" space="personal" value={null} onChange={onChange} />)
    const input = screen.getByLabelText('Âm thanh của nhóm')
    await userEvent.upload(input, new File(['x'], 'bai-7-8.mp3', { type: 'audio/mpeg' }))
    expect(onChange).toHaveBeenCalledWith({ id: 'm9', name: 'bai-7-8.mp3', kind: 'audio', status: 'draft' })
    expect(input).toHaveAttribute('accept', 'audio/*')
  })

  it('routes pasted and dropped images to one field and leaves plain text alone', () => {
    const prompt = vi.fn()
    const option = vi.fn()
    renderWithIntl(
      <div role="dialog">
        <p>Prompt</p>
        <MediaField dropTarget="question" id="prompt" label="Question" kind="image" space="system" value={null} onChange={prompt} />
        <MediaField dropTarget="option" id="option" label="Option" kind="image" space="system" value={null} onChange={option} />
      </div>,
    )
    const files = [new File(['x'], 'picture.png', { type: 'image/png' })]
    expect(fireEvent.paste(screen.getByText('Prompt'), { clipboardData: { files: [] } })).toBe(true)
    fireEvent.paste(screen.getByText('Prompt'), { clipboardData: { files } })
    fireEvent.paste(screen.getByLabelText('Option'), { clipboardData: { files } })
    fireEvent.drop(screen.getByLabelText('Option'), { dataTransfer: { files } })
    expect(prompt).toHaveBeenCalledTimes(1)
    expect(option).toHaveBeenCalledTimes(2)
    expect(option).toHaveBeenCalledWith(expect.objectContaining({ name: 'picture.png' }))
  })

  it('shows the file by name and removes it', async () => {
    const onChange = vi.fn()
    renderWithIntl(<MediaField id="q-media" label="Ảnh của câu" kind="image" space="system" value={{ id: 'm1', name: 'tranh-1.png', kind: 'image', status: 'published' }} onChange={onChange} />)
    expect(screen.getByText('tranh-1.png')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Bỏ tệp khỏi Ảnh của câu' }))
    expect(onChange).toHaveBeenCalledWith(null)
  })

  it('shows the progress with a cancel, and the refusal', () => {
    upload.state = { uploading: true, sent: 0.4, failure: null }
    const { unmount } = renderWithIntl(<MediaField id="a" label="Ảnh của câu" kind="image" space="system" value={null} onChange={vi.fn()} />)
    expect(screen.getByText('Đang tải lên 40%')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Huỷ tải tệp cho Ảnh của câu' })).toBeInTheDocument()
    unmount()
    upload.state = { uploading: false, sent: 0, failure: 'Tệp quá lớn' }
    renderWithIntl(<MediaField id="b" label="Ảnh của câu" kind="image" space="system" value={null} onChange={vi.fn()} />)
    expect(screen.getByText('Tệp quá lớn')).toBeInTheDocument()
    upload.state = { uploading: false, sent: 0, failure: null }
  })
})
