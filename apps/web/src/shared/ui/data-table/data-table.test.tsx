import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { DataTable, type DataTableColumn } from './data-table'
import { DataTablePager } from './data-table-pager'
import { DataTableRowView } from './data-table-row-view'
import { DataTableFilter, DataTableSearch, DataTableSort, DataTableToolbar } from './data-table-toolbar'

interface Row {
  id: string
  name: string
  count: number
}
const ROWS: Row[] = [
  { id: 'a', name: 'An', count: 3 },
  { id: 'b', name: 'Bình', count: 12 },
]
const COLUMNS: DataTableColumn<Row>[] = [
  { id: 'name', header: 'Tên', sortKey: 'name', cell: (row) => row.name },
  { id: 'count', header: 'Số thẻ', align: 'end', cell: (row) => row.count },
]

const table = (props: Partial<Parameters<typeof DataTable<Row>>[0]> = {}) =>
  renderWithIntl(
    <DataTable<Row>
      label="Bộ thẻ"
      columns={COLUMNS}
      rows={ROWS}
      rowKey={(row) => row.id}
      phoneRow={(row) => <span>{`${row.name} · ${row.count}`}</span>}
      status="ready"
      sort={{ key: 'name', dir: 'asc' }}
      onSort={vi.fn()}
      emptyLabel="Không có gì."
      errorLabel="Không tải được."
      onRetry={vi.fn()}
      {...props}
    />,
  )

describe('DataTable', () => {
  it('draws the rows as a table and, for a phone, as a list; a sortable header is a button that says its order', async () => {
    const onSort = vi.fn()
    table({ onSort })
    const grid = screen.getByRole('table', { name: 'Bộ thẻ' })
    expect(within(grid).getAllByRole('row')).toHaveLength(3)
    expect(within(grid).getByRole('columnheader', { name: /Tên/ })).toHaveAttribute('aria-sort', 'ascending')
    expect(within(screen.getByRole('list', { name: 'Bộ thẻ' })).getByText('Bình · 12')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Sắp xếp theo Tên' }))
    expect(onSort).toHaveBeenCalledWith('name')
  })

  it('keeps the place while loading, says an empty result, and offers a retry after a failure', async () => {
    const { unmount } = table({ status: 'loading' })
    expect(screen.getByRole('status', { name: 'Đang tải…' })).toBeInTheDocument()
    unmount()
    const empty = table({ rows: [] })
    expect(screen.getByText('Không có gì.')).toBeInTheDocument()
    empty.unmount()
    const onRetry = vi.fn()
    table({ status: 'offline', onRetry })
    expect(screen.getByText('Đang ngoại tuyến. Kiểm tra kết nối rồi thử lại.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalled()
  })

  it('dims the previous rows while the next page is read', () => {
    table({ refreshing: true })
    expect(screen.getByRole('table', { name: 'Bộ thẻ' }).closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
  })

  it('supports compact density and marks the active row', () => {
    table({ density: 'compact', activeRowKey: 'b' })
    const container = screen.getByRole('table', { name: 'Bộ thẻ' }).closest('[data-slot="data-table"]')
    expect(container).toHaveAttribute('data-density', 'compact')
    const rows = within(screen.getByRole('table', { name: 'Bộ thẻ' })).getAllByRole('row')
    expect(rows[2]).toHaveAttribute('data-active', '')
    expect(rows[1]).not.toHaveAttribute('data-active')
  })
})

describe('DataTableRowView navigation', () => {
  it('renders previous and next controls in the dialog header and calls their handlers', async () => {
    const onPrev = vi.fn()
    const onNext = vi.fn()
    renderWithIntl(
      <DataTableRowView
        open
        onOpenChange={vi.fn()}
        title="Bản ghi 2"
        navigation={{ hasPrev: true, hasNext: false, onPrev, onNext, prevLabel: 'Dòng trước', nextLabel: 'Dòng sau', positionLabel: '2 / 2' }}
      >
        <p>Chi tiết</p>
      </DataTableRowView>,
    )
    const dialog = await screen.findByRole('dialog', { name: 'Bản ghi 2' })
    assertScreenContracts(dialog)
    const prev = within(dialog).getByRole('button', { name: 'Dòng trước' })
    const next = screen.getByRole('button', { name: 'Dòng sau' })
    expect(prev).toBeEnabled()
    expect(next).toBeDisabled()
    expect(screen.getByText('2 / 2')).toBeInTheDocument()
    await userEvent.click(prev)
    expect(onPrev).toHaveBeenCalledTimes(1)
  })
})

describe('DataTablePager', () => {
  it('says the range of the true total and moves between pages', async () => {
    const onPageChange = vi.fn()
    renderWithIntl(<DataTablePager page={2} size={20} total={45} noun="tài khoản" onPageChange={onPageChange} onSizeChange={vi.fn()} />)
    expect(screen.getByText('21–40 / 45 tài khoản')).toBeInTheDocument()
    expect(screen.getByText('Trang 2 / 3')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Trang cuối' }))
    expect(onPageChange).toHaveBeenLastCalledWith(3)
    await userEvent.click(screen.getByRole('button', { name: 'Trang đầu' }))
    expect(onPageChange).toHaveBeenLastCalledWith(1)
  })

  it('keeps four-digit page labels in their own stacked row on narrow screens without losing navigation controls', async () => {
    const onPageChange = vi.fn()
    renderWithIntl(<DataTablePager page={1000} size={20} total={20000} noun="tài khoản" onPageChange={onPageChange} onSizeChange={vi.fn()} />)
    const label = screen.getByText('Trang 1.000 / 1.000')
    expect(label).toBeInTheDocument()
    expect(label.parentElement).toHaveClass('flex-col', 'sm:flex-row')
    expect(screen.getByRole('button', { name: 'Trang sau' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Trang cuối' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Trang trước' }))
    expect(onPageChange).toHaveBeenLastCalledWith(999)
  })
})

describe('DataTableSearch', () => {
  it('sends the search on Enter, and the × empties it at once', async () => {
    const onSearch = vi.fn()
    renderWithIntl(<DataTableSearch value="" label="Tìm" onSearch={onSearch} />)
    await userEvent.type(screen.getByRole('searchbox', { name: 'Tìm' }), '  lan {Enter}')
    expect(onSearch).toHaveBeenLastCalledWith('lan')
    await userEvent.click(screen.getByRole('button', { name: 'Xoá ô tìm' }))
    expect(onSearch).toHaveBeenLastCalledWith('')
    expect(screen.getByRole('searchbox', { name: 'Tìm' })).toHaveValue('')
  })
  it('names the field with the full sentence but shows only a short placeholder', () => {
    renderWithIntl(<DataTableSearch value="" label="Tìm theo tên trung tâm hoặc hiệu trưởng" onSearch={vi.fn()} />)
    expect(screen.getByRole('searchbox', { name: 'Tìm theo tên trung tâm hoặc hiệu trưởng' })).toHaveAttribute('placeholder', 'Tìm kiếm')
  })
})

describe('DataTableToolbar', () => {
  const items = [
    { value: null, label: 'Mọi trạng thái' },
    { value: 'active', label: 'Đang hoạt động' },
  ]

  it('opens the filters and the order in a sheet from one button that counts what is on (SCR-A-TABLE-FILTERS)', async () => {
    const onClear = vi.fn()
    renderWithIntl(
      <DataTableToolbar search={<DataTableSearch value="" label="Tìm" onSearch={vi.fn()} />} activeCount={2} onClear={onClear}>
        <DataTableFilter label="Trạng thái" value="active" items={items} onChange={vi.fn()} />
        <DataTableSort columns={[{ key: 'name', label: 'Tên' }]} sort={{ key: 'name', dir: 'asc' }} onSortChange={vi.fn()} />
      </DataTableToolbar>,
    )
    expect(screen.getAllByRole('searchbox', { name: 'Tìm' })).toHaveLength(1)
    await userEvent.click(screen.getByRole('button', { name: 'Bộ lọc và sắp xếp, 2 đang bật' }))
    const sheet = await screen.findByRole('dialog', { name: 'Bộ lọc và sắp xếp' })
    assertScreenContracts(sheet)
    expect(within(sheet).getByText('Trạng thái')).toBeInTheDocument()
    expect(within(sheet).getByText('Sắp xếp')).toBeInTheDocument()
    await userEvent.click(within(sheet).getByRole('button', { name: 'Bỏ lọc' }))
    expect(onClear).toHaveBeenCalled()
    await userEvent.click(within(sheet).getAllByRole('button', { name: 'Xong' }).at(-1) as HTMLElement)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})

describe('DataTable secondary columns (minWidth xl)', () => {
  const columns: DataTableColumn<Row>[] = [
    { id: 'name', header: 'Tên', sortKey: 'name', cell: (row) => row.name },
    { id: 'count', header: 'Số thẻ', sortKey: 'count', align: 'end', minWidth: 'xl', cell: (row) => row.count },
    { id: 'note', header: 'Ghi chú', minWidth: 'xl', cell: () => 'x' },
  ]
  const cellsOf = (header: string) => {
    const head = screen.getAllByRole('columnheader').find((element) => element.textContent === header) as HTMLElement
    const index = [...(head.parentElement?.children ?? [])].indexOf(head)
    const cells = screen.getAllByRole('row').slice(1).map((row) => row.children[index] as HTMLElement)
    return [head, ...cells]
  }

  it('hides a secondary column below xl, in its header and every cell (Lead 24.2l)', () => {
    table({ columns })
    for (const element of [...cellsOf('Ghi chú'), ...cellsOf('Số thẻ')]) expect(element).toHaveClass('hidden', 'xl:table-cell')
    for (const element of cellsOf('Tên')) expect(element).not.toHaveClass('hidden')
  })

  it('never hides the column the table is sorted by', () => {
    table({ columns, sort: { key: 'count', dir: 'desc' } })
    for (const element of cellsOf('Số thẻ')) expect(element).not.toHaveClass('hidden')
    for (const element of cellsOf('Ghi chú')) expect(element).toHaveClass('hidden')
  })
})
