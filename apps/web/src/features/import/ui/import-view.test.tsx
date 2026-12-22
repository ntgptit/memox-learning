import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { ImportView, type ImportViewProps } from './import-view'

const props = (overrides: Partial<ImportViewProps> = {}): ImportViewProps => ({
  status: 'ready',
  step: 'data',
  data: { source: 'file', onSourceChange: vi.fn(), fileName: null, reading: false, fileError: null, onFile: vi.fn(), pastedText: '', onPastedTextChange: vi.fn() },
  columns: {
    dataLabel: 'an-vat.csv',
    rowCount: 48,
    onChangeData: vi.fn(),
    roles: ['first', 'second', 'skip'],
    onRoleChange: vi.fn(),
    previewRows: [
      ['김치찌개', 'canh kim chi', 'món canh'],
      ['떡볶이', 'bánh gạo cay', 'ăn vặt'],
    ],
    header: null,
    hasHeader: false,
    onHasHeaderChange: vi.fn(),
    hierarchyFound: false,
    hierarchyMode: false,
    onHierarchyModeChange: vi.fn(),
  },
  deck: {
    deckName: 'an-vat',
    onDeckNameChange: vi.fn(),
    nameReadOnly: false,
    maxNameLength: 255,
    languages: [
      { value: '1', label: 'Tiếng Hàn' },
      { value: '2', label: 'Tiếng Việt' },
    ],
    firstLanguageId: '1',
    secondLanguageId: '2',
    onLanguageChange: vi.fn(),
    nameError: null,
    languageError: null,
    previewCards: [{ first: '김치찌개', second: 'canh kim chi' }],
    previewTotal: 48,
  },
  problem: null,
  summary: '48 thẻ sẽ được nhập; không bỏ dòng nào.',
  canGoOn: true,
  onNext: vi.fn(),
  onPrevious: vi.fn(),
  importing: false,
  onImport: vi.fn(),
  ...overrides,
})

describe('ImportView (S19, SCR-C-IMPORT)', () => {
  it('opens on the data step: the file and paste tabs and the drop zone (ST-C-IMPORT-STEP-DATA)', () => {
    renderWithIntl(<ImportView {...props()} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Nhập thẻ' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Tải tệp lên' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Dán nội dung' })).toBeInTheDocument()
    expect(screen.getByText('Chọn tệp hoặc kéo thả vào đây')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Các bước nhập' })).getAllByRole('listitem')[0]).toHaveAttribute('aria-current', 'step')
    expect(screen.queryByRole('button', { name: 'Bước trước' })).toBeNull()
  })

  it('lights the drop zone while a file is dragged over it and reads the dropped file (ST-C-IMPORT-DRAGGING, ACT-C-IMPORT-PICK-FILE)', () => {
    const onFile = vi.fn()
    const view = props()
    renderWithIntl(<ImportView {...props({ data: { ...view.data, onFile } })} />)
    const zone = screen.getByText('Chọn tệp hoặc kéo thả vào đây').closest('[data-part="drop"]')!
    fireEvent.dragOver(zone, { dataTransfer: { files: [] } })
    expect(zone).toHaveAttribute('data-dragging', 'true')
    expect(screen.getByText('Thả tệp để đọc')).toBeInTheDocument()
    const file = new File(['a,b'], 'words.csv', { type: 'text/csv' })
    fireEvent.drop(zone, { dataTransfer: { files: [file] } })
    expect(onFile).toHaveBeenCalledWith(file)
    expect(zone).not.toHaveAttribute('data-dragging')
  })

  it('says when the file cannot be read (ST-C-IMPORT-READ-FAILED)', () => {
    const view = props()
    renderWithIntl(<ImportView {...props({ data: { ...view.data, fileError: 'Không đọc được tệp này.' } })} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Không đọc được tệp này.')
  })

  it('takes pasted text (ACT-C-IMPORT-PASTE)', async () => {
    const onPastedTextChange = vi.fn()
    const view = props()
    renderWithIntl(<ImportView {...props({ data: { ...view.data, source: 'paste', onPastedTextChange } })} />)
    await userEvent.type(screen.getByLabelText('Nội dung dán'), 'a')
    expect(onPastedTextChange).toHaveBeenCalledWith('a')
  })

  it('shows each column with its role over the first rows, and the options (ST-C-IMPORT-STEP-COLUMNS)', () => {
    renderWithIntl(<ImportView {...props({ step: 'columns' })} />)
    expect(screen.getByText('an-vat.csv')).toBeInTheDocument()
    expect(screen.getByText('48 dòng, 3 cột')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Cột 1 là' })).toHaveTextContent('Mặt trước')
    expect(screen.getByRole('combobox', { name: 'Cột 3 là' })).toHaveTextContent('Bỏ qua')
    expect(screen.getByRole('cell', { name: '김치찌개' })).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Dòng đầu là tiêu đề' })).toBeInTheDocument()
    expect(screen.queryByRole('switch', { name: /phân cấp/ })).toBeNull()
    expect(screen.getByText('48 thẻ sẽ được nhập; không bỏ dòng nào.')).toBeInTheDocument()
  })

  it('maps a column and goes on or back (ACT-C-IMPORT-MAP, ACT-C-IMPORT-NEXT, ACT-C-IMPORT-PREV)', async () => {
    const view = props({ step: 'columns' })
    const onRoleChange = vi.fn()
    renderWithIntl(<ImportView {...view} columns={{ ...view.columns, onRoleChange }} />)
    await userEvent.click(screen.getByRole('combobox', { name: 'Cột 3 là' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Mặt sau' }))
    expect(onRoleChange).toHaveBeenCalledWith(2, 'second')
    await userEvent.click(screen.getByRole('button', { name: 'Tiếp' }))
    expect(view.onNext).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Bước trước' }))
    expect(view.onPrevious).toHaveBeenCalled()
  })

  it('holds the step while the columns are wrong, and says why (ST-C-IMPORT-READ-FAILED: noCards)', () => {
    renderWithIntl(<ImportView {...props({ step: 'columns', problem: 'Không dòng nào có đủ từ ở cả hai ngôn ngữ.', summary: null, canGoOn: false })} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Không dòng nào có đủ từ ở cả hai ngôn ngữ.')
    expect(screen.getByRole('button', { name: 'Tiếp' })).toBeDisabled()
  })

  it('offers the hierarchy switch when the data has its markers, without the header switch (ST-C-IMPORT-HIERARCHY)', () => {
    const view = props({ step: 'columns' })
    renderWithIntl(<ImportView {...view} columns={{ ...view.columns, hierarchyFound: true, hierarchyMode: true }} />)
    expect(screen.getByRole('switch', { name: 'Excel có phân cấp (# bộ gốc, * bộ con)' })).toBeChecked()
    expect(screen.queryByRole('switch', { name: 'Dòng đầu là tiêu đề' })).toBeNull()
  })

  it('names the broken row of a hierarchy (ST-C-IMPORT-HIERARCHY-ERROR)', () => {
    renderWithIntl(<ImportView {...props({ step: 'columns', problem: 'Dòng 3: cấu trúc không hợp lệ (x).', canGoOn: false })} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Dòng 3')
  })

  it('asks the new deck name and languages over the first cards (ST-C-IMPORT-STEP-DECK)', () => {
    renderWithIntl(<ImportView {...props({ step: 'deck' })} />)
    expect(screen.getByLabelText('Tên bộ thẻ mới')).toHaveValue('an-vat')
    expect(screen.getByRole('combobox', { name: 'Ngôn ngữ từ vựng (mặt trước)' })).toHaveTextContent('Tiếng Hàn')
    expect(screen.getByText('canh kim chi')).toBeInTheDocument()
    expect(screen.getByText('…và 47 thẻ nữa')).toBeInTheDocument()
  })

  it('shows what is missing (ST-C-IMPORT-VALIDATION)', () => {
    const view = props({ step: 'deck' })
    renderWithIntl(<ImportView {...view} deck={{ ...view.deck, deckName: '', firstLanguageId: '', nameError: 'Đặt tên cho bộ thẻ mới.', languageError: 'Chọn ngôn ngữ cho cả hai phía.' }} />)
    expect(screen.getByLabelText('Tên bộ thẻ mới')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Đặt tên cho bộ thẻ mới.')).toBeInTheDocument()
    expect(screen.getByText('Chọn ngôn ngữ cho cả hai phía.')).toBeInTheDocument()
  })

  it('imports once: the button turns busy and cannot be pressed again (ACT-C-IMPORT-IMPORT, ST-C-IMPORT-SUBMITTING)', async () => {
    const onImport = vi.fn()
    const { rerender } = renderWithIntl(<ImportView {...props({ step: 'deck', onImport })} />)
    await userEvent.click(screen.getByRole('button', { name: 'Nhập' }))
    expect(onImport).toHaveBeenCalledTimes(1)
    rerender(<ImportView {...props({ step: 'deck', onImport, importing: true })} />)
    expect(screen.getByRole('button', { name: 'Đang nhập…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Bước trước' })).toBeDisabled()
  })

  it('says when the decks on the device cannot be read (ST-C-IMPORT-LOAD-FAILED)', () => {
    renderWithIntl(<ImportView {...props({ status: 'error' })} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Chưa đọc được danh sách bộ thẻ trên máy này.')
    expect(screen.queryByRole('tab')).toBeNull()
  })

  it('stops before the wizard when there are no languages on the device (ST-C-IMPORT-NO-LANGUAGES)', () => {
    renderWithIntl(<ImportView {...props({ status: 'noLanguages' })} />)
    expect(screen.getByText(/Chưa có danh sách ngôn ngữ/)).toBeInTheDocument()
    expect(screen.queryByRole('tab')).toBeNull()
  })

  it('frames the loading skeleton inside a raised Bento card with an accessible sr-only status', () => {
    const { container } = renderWithIntl(<ImportView {...props({ status: 'loading' })} />)
    const status = screen.getByRole('status', { name: 'Đang tải…' })
    expect(status).toHaveClass('sr-only', 'type-meta')
    expect(status).toHaveAttribute('aria-busy', 'true')
    expect(status.parentElement).toHaveClass('bg-surface-raised')
    expect(container.firstElementChild).toHaveClass('bg-surface-tint')
  })

  it('frames stepper, drop well, tip panel, deck preview and action dock without box-in-box nesting', () => {
    const { container, rerender } = renderWithIntl(<ImportView {...props({ step: 'data' })} />)
    assertScreenContracts(container)
    expect(container.firstElementChild).toHaveClass('bg-surface-tint')
    expect(screen.getByRole('list', { name: 'Các bước nhập' })).toHaveClass('bg-surface-raised')
    const drop = container.querySelector('[data-part="drop"]')
    expect(drop).toHaveClass('bg-surface-tint/60')
    expect(drop).not.toHaveClass('shadow-card-rest')
    const tipPanel = container.querySelector('[data-part="ftwo/fstack"]')
    expect(tipPanel).toHaveClass('bg-surface-raised')
    expect(tipPanel?.querySelector('[data-slot="alert"]')).toBeNull()
    const actbar = container.querySelector('[data-part="actbar"]')
    expect(actbar).toHaveClass('bg-surface-raised')
    expect(actbar?.querySelector('[data-slot="action-group"]')).toHaveClass('w-full', 'justify-between', 'md:w-auto', 'md:justify-end')
    expect(screen.getByRole('button', { name: 'Tiếp' })).toHaveClass('w-full', 'md:w-fit')

    rerender(<ImportView {...props({ step: 'columns' })} />)
    assertScreenContracts(container)
    expect(container.querySelector('[data-part="ftwo/row"]')).toHaveClass('bg-surface-raised')
    expect(container.querySelector('[data-part="ftwo/table"]')?.closest('.bg-surface-raised')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Tiếp' })).not.toHaveClass('w-full')

    rerender(<ImportView {...props({ step: 'deck' })} />)
    assertScreenContracts(container)
    const previewHeading = screen.getByRole('heading', { level: 2, name: 'Thẻ sẽ tạo' })
    expect(previewHeading.parentElement).toHaveClass('bg-surface-raised')
    const previewList = within(previewHeading.parentElement!).getByRole('list')
    expect(previewList).toHaveClass('divide-y')
    expect(previewList).not.toHaveClass('shadow-card-rest')
  })
})
