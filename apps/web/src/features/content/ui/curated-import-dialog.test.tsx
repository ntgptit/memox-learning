import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { useTableFile } from '@/infrastructure/spreadsheet/use-table-file'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { CuratedImportDialog } from './curated-import-dialog'

const csv = (text: string, name = 'words.csv') => new File([new TextEncoder().encode(text)], name, { type: 'text/csv' })

function DialogHarness({ onImport }: { onImport: (cards: import('../domain/curated-import').ImportCard[]) => void }) {
  const { fileName, rows, readFailed, read } = useTableFile()
  return <CuratedImportDialog busy={false} fileName={fileName} rows={rows} readFailed={readFailed} onFile={read} onImport={onImport} onClose={vi.fn()} />
}

function renderDialog(onImport = vi.fn()) {
  renderWithIntl(<DialogHarness onImport={onImport} />)
  return onImport
}

async function pick(user: ReturnType<typeof userEvent.setup>, file: File) {
  await user.upload(document.querySelector('input[type="file"]') as HTMLInputElement, file)
}

describe('CuratedImportDialog', () => {
  it('previews the cards and lists the rows that cannot be used with their line numbers', async () => {
    const user = userEvent.setup({ applyAccept: false })
    renderDialog()
    assertScreenContracts(document.body)
    expect(screen.getByRole('button', { name: 'Nhập' })).toBeDisabled()
    await pick(user, csv('word,meaning\nhello,xin chào\nlonely,\n,chỉ có nghĩa\ngoodbye,tạm biệt\n\n'))
    expect(await screen.findByText(/1 thẻ hợp lệ|2 thẻ hợp lệ/)).toHaveTextContent('2 thẻ hợp lệ · 2 dòng lỗi')
    expect(screen.getByRole('list', { name: 'Xem trước' })).toHaveTextContent('hello')
    const errors = screen.getByRole('list', { name: 'Các dòng không dùng được' })
    expect(errors).toHaveTextContent('Dòng 3: thiếu chữ mặt 2')
    expect(errors).toHaveTextContent('Dòng 4: thiếu chữ mặt 1')
    expect(screen.getByRole('button', { name: 'Nhập 2 thẻ' })).not.toBeDisabled()
  })

  it('imports the good rows only', async () => {
    const user = userEvent.setup({ applyAccept: false })
    const onImport = renderDialog()
    await pick(user, csv('word,meaning\nhello,xin chào\nlonely,\n'))
    await user.click(await screen.findByRole('button', { name: 'Nhập 1 thẻ' }))
    expect(onImport).toHaveBeenCalledWith([expect.objectContaining({ firstText: 'hello', secondText: 'xin chào' })])
  })

  it('counts the first row as a card when it is not a header', async () => {
    const user = userEvent.setup({ applyAccept: false })
    renderDialog()
    await pick(user, csv('hello,xin chào\ngoodbye,tạm biệt\n'))
    expect(await screen.findByText(/thẻ hợp lệ/)).toHaveTextContent('1 thẻ hợp lệ')
    await user.click(screen.getByRole('checkbox', { name: 'Dòng đầu là tiêu đề' }))
    expect(screen.getByText(/thẻ hợp lệ/)).toHaveTextContent('2 thẻ hợp lệ')
  })

  it('takes an optional column once it is mapped', async () => {
    const user = userEvent.setup({ applyAccept: false })
    const onImport = renderDialog()
    await pick(user, csv('hello,xin chào,Hello!\n'))
    await user.click(await screen.findByRole('button', { name: 'Cột tuỳ chọn' }))
    await user.click(screen.getByRole('combobox', { name: 'Ví dụ mặt 1' }))
    await user.click(await screen.findByRole('option', { name: /Cột 3/ }))
    await user.click(screen.getByRole('checkbox', { name: 'Dòng đầu là tiêu đề' }))
    await user.click(screen.getByRole('button', { name: 'Nhập 1 thẻ' }))
    expect(onImport).toHaveBeenCalledWith([expect.objectContaining({ firstExample: 'Hello!' })])
  })

  it('says so when the two sides use the same column or the file cannot be read', async () => {
    const user = userEvent.setup({ applyAccept: false })
    renderDialog()
    await pick(user, new File([new Uint8Array([0x50, 0x4b, 0, 0])], 'broken.xlsx'))
    expect(await screen.findByText('Không đọc được tệp này. Dùng CSV, TSV hoặc Excel.')).toBeInTheDocument()
    await pick(user, csv('word,meaning\nhello,xin chào\n'))
    await screen.findByText(/thẻ hợp lệ/)
    await user.click(screen.getByRole('combobox', { name: /Chữ mặt 2/ }))
    await user.click(within(await screen.findByRole('listbox')).getByRole('option', { name: 'Không dùng' }))
    expect(await screen.findByText('Chọn cột cho chữ của cả hai mặt.')).toBeInTheDocument()
  })
})
