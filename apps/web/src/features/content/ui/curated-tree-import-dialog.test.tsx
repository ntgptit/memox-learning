import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { useTableFile } from '@/infrastructure/spreadsheet/use-table-file'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ContentSource } from '../data/content-admin'

import { CuratedTreeImportDialog, type TreeImportChoice } from './curated-tree-import-dialog'

const csv = (text: string, name = 'topik.csv') => new File([new TextEncoder().encode(text)], name, { type: 'text/csv' })
const SOURCES: ContentSource[] = [{ id: 's1', name: 'MemoX', author: null, url: null, license: 'self_authored', licenseNote: null, archived: false }]
const LANGUAGES = [{ id: 2, name: 'Vietnamese' }, { id: 3, name: 'Korean' }]

function Harness({ onImport, first = 3, second = 2 }: { onImport: (choice: TreeImportChoice) => void; first?: number; second?: number }) {
  const { fileName, rows, readFailed, read } = useTableFile()
  return (
    <CuratedTreeImportDialog
      busy={false}
      fileName={fileName}
      rows={rows}
      readFailed={readFailed}
      onFile={read}
      languages={LANGUAGES}
      sources={SOURCES}
      defaultLanguages={{ firstLanguageId: first, secondLanguageId: second }}
      onImport={onImport}
      onClose={vi.fn()}
    />
  )
}

async function pick(user: ReturnType<typeof userEvent.setup>, file: File) {
  await user.upload(document.querySelector('input[type="file"]') as HTMLInputElement, file)
}

const TREE = '#Topik,\n*Bài 1,\n사과,quả táo\n*Bài 2,\n물,nước\n불,lửa\n'

describe('CuratedTreeImportDialog (SCR-A-CURATED-TREE-IMPORT)', () => {
  it('shows the format and its example before a file, and waits (ST-A-CURATED-TREE-IMPORT-OPEN)', () => {
    renderWithIntl(<Harness onImport={vi.fn()} />)
    const dialog = screen.getByRole('dialog', { name: 'Nhập bộ thẻ mẫu từ tệp' })
    expect(dialog).toBeInTheDocument()
    assertScreenContracts(dialog)
    expect(screen.getByLabelText('Ví dụ định dạng')).toHaveTextContent('#Bộ gốc')
    expect(screen.getByRole('button', { name: 'Nhập' })).toBeDisabled()
  })

  it('previews the decks the file makes, then imports them with the languages and the source (ST-A-CURATED-TREE-IMPORT-PREVIEW, -VALIDATION, ACT-A-CURATED-TREE-IMPORT-CONFIRM)', async () => {
    const user = userEvent.setup({ applyAccept: false })
    const onImport = vi.fn()
    renderWithIntl(<Harness onImport={onImport} />)
    await pick(user, csv(TREE))
    expect(await screen.findByRole('status')).toHaveTextContent('Một bộ gốc, 2 bộ con, 3 thẻ')
    const preview = screen.getByRole('list', { name: 'Xem trước' })
    expect(within(preview).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Topik', 'Bài 11 thẻ', 'Bài 22 thẻ'])
    await user.click(screen.getByRole('button', { name: 'Nhập 3 bộ, 3 thẻ' }))
    expect(onImport).not.toHaveBeenCalled()
    expect(screen.getByRole('combobox', { name: 'Nguồn' })).toHaveFocus()
    await user.click(screen.getByRole('combobox', { name: 'Nguồn' }))
    await user.click(await screen.findByRole('option', { name: 'MemoX' }))
    await user.click(screen.getByRole('button', { name: 'Nhập 3 bộ, 3 thẻ' }))
    expect(onImport).toHaveBeenCalledWith(expect.objectContaining({ firstLanguageId: 3, secondLanguageId: 2, sourceId: 's1', decks: expect.arrayContaining([expect.objectContaining({ firstName: 'Topik', parent: null })]) }))
  })

  it('names the row that stops the tree and does not import (ST-A-CURATED-TREE-IMPORT-FILE-ERROR)', async () => {
    const user = userEvent.setup({ applyAccept: false })
    renderWithIntl(<Harness onImport={vi.fn()} />)
    await pick(user, csv('#Topik,\n사과,quả táo\n*Bài 1,\n물,nước\n'))
    expect(await screen.findByText(/^Một bộ vừa có thẻ vừa có bộ con\. Mỗi bộ chỉ chứa thẻ hoặc bộ con\. Ở dòng \d+\.$/)).toBeInTheDocument()
    expect(screen.getByLabelText('Tệp')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('button', { name: 'Nhập' })).toBeDisabled()
  })

  it('says a file it cannot read, and two same languages (ST-A-CURATED-TREE-IMPORT-READ-FAILED, -VALIDATION)', async () => {
    const user = userEvent.setup({ applyAccept: false })
    renderWithIntl(<Harness onImport={vi.fn()} first={2} second={2} />)
    expect(screen.getByText('Hai mặt cần hai ngôn ngữ khác nhau.')).toBeInTheDocument()
    await pick(user, new File([new Uint8Array([0x50, 0x4b, 0, 0])], 'broken.xlsx'))
    expect(await screen.findByText('Không đọc được tệp này. Dùng CSV, TSV hoặc Excel.')).toBeInTheDocument()
  })
})
