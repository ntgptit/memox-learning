import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { Field, FieldLabel } from '@/components/ui/field'

import { renderWithIntl } from '../../../tests/render'

import { FileField } from './file-field'

function field(props: Partial<Parameters<typeof FileField>[0]> = {}) {
  const onFiles = vi.fn()
  renderWithIntl(
    <Field>
      <FieldLabel htmlFor="pick">Tệp âm thanh</FieldLabel>
      <FileField id="pick" accept="audio/*" onFiles={onFiles} {...props} />
    </Field>,
  )
  const input = screen.getByLabelText(/Tệp âm thanh/) as HTMLInputElement
  return { onFiles, input }
}

describe('FileField', () => {
  it('says in the app language that nothing is picked, and names the picked file', async () => {
    const user = userEvent.setup()
    const { onFiles, input } = field()
    expect(screen.getByText('Chọn tệp')).toBeInTheDocument()
    expect(screen.getByText('Chưa chọn tệp')).toBeInTheDocument()
    const file = new File(['x'], 'bai-nghe-1.mp3', { type: 'audio/mpeg' })
    await user.upload(input, file)
    expect(onFiles).toHaveBeenCalledWith([file])
    expect(screen.getByText('bai-nghe-1.mp3')).toBeInTheDocument()
    expect(input).toHaveAccessibleDescription('bai-nghe-1.mp3')
  })

  it('counts several picked files', async () => {
    const user = userEvent.setup()
    const { onFiles, input } = field({ multiple: true })
    await user.upload(input, [new File(['a'], 'a.mp3', { type: 'audio/mpeg' }), new File(['b'], 'b.mp3', { type: 'audio/mpeg' }), new File(['c'], 'c.mp3', { type: 'audio/mpeg' })])
    expect(onFiles.mock.calls[0]?.[0]).toHaveLength(3)
    expect(screen.getByText('Đã chọn 3 tệp')).toBeInTheDocument()
  })

  it('is reached by the keyboard: the native file input is the one tab stop, the face is not another', async () => {
    const user = userEvent.setup()
    const { input } = field()
    await user.tab()
    expect(input).toHaveFocus()
    await user.tab()
    expect(document.body).toHaveFocus()
  })

  it('keeps accept, multiple, disabled and the invalid state on the native input', () => {
    const { input } = field({ multiple: true, disabled: true, invalid: true })
    expect(input).toHaveAttribute('type', 'file')
    expect(input).toHaveAttribute('accept', 'audio/*')
    expect(input.multiple).toBe(true)
    expect(input).toBeDisabled()
    expect(input).toHaveAttribute('aria-invalid', 'true')
  })

  it('takes its own name when the screen draws no field label, and can leave the file name to the screen', () => {
    renderWithIntl(<FileField aria-label="Chọn ảnh đại diện" label="Đổi ảnh" name="hidden" onFiles={() => {}} />)
    expect(screen.getByLabelText('Chọn ảnh đại diện')).toHaveAttribute('type', 'file')
    expect(screen.getByText('Đổi ảnh')).toBeInTheDocument()
    expect(screen.queryByText('Chưa chọn tệp')).toBeNull()
  })

  it('speaks English when the app does', () => {
    renderWithIntl(<FileField onFiles={() => {}} />, { locale: 'en' })
    expect(screen.getByText('Choose file')).toBeInTheDocument()
    expect(screen.getByText('No file chosen')).toBeInTheDocument()
  })
})
