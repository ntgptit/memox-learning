import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderWithIntl } from '../../../../tests/render'

import { ExamMediaProvider, ExamPicture } from './exam-picture'

describe('ExamPicture', () => {
  it('shows the picture once its address is known', () => {
    renderWithIntl(<ExamPicture src="blob:one" alt="Hình của đề bài" />)
    expect(screen.getByRole('img', { name: 'Hình của đề bài' })).toHaveAttribute('src', 'blob:one')
  })

  it('says the picture could not be loaded and offers to try again when its address is missing', async () => {
    const retry = vi.fn()
    renderWithIntl(
      <ExamMediaProvider status="failed" retry={retry}>
        <ExamPicture src={undefined} alt="Hình của đề bài" />
      </ExamMediaProvider>,
    )
    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.getByText('Không tải được hình.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('says so when the picture file itself fails to load, and loads it again on retry', async () => {
    const retry = vi.fn()
    renderWithIntl(
      <ExamMediaProvider status="ready" retry={retry}>
        <ExamPicture src="blob:broken" alt="Hình của đề bài" />
      </ExamMediaProvider>,
    )
    fireEvent.error(screen.getByRole('img', { name: 'Hình của đề bài' }))
    expect(screen.getByText('Không tải được hình.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(retry).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('img', { name: 'Hình của đề bài' })).toBeInTheDocument()
  })

  it('shows nothing while the address is still loading', () => {
    renderWithIntl(
      <ExamMediaProvider status="loading" retry={vi.fn()}>
        <ExamPicture src={undefined} alt="Hình của đề bài" />
      </ExamMediaProvider>,
    )
    expect(screen.queryByText('Không tải được hình.')).toBeNull()
  })

  it('inside an answer it only names the failure, without a nested button', () => {
    renderWithIntl(
      <ExamMediaProvider status="failed" retry={vi.fn()}>
        <ExamPicture src={undefined} alt="" inline />
      </ExamMediaProvider>,
    )
    expect(screen.getByText('Không tải được hình.')).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
