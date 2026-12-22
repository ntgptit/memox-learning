import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { SyncStatusPopover, type SyncStatusPopoverLabels } from './sync-status-popover'

const LABELS: SyncStatusPopoverLabels = {
  triggerLabel: 'Trạng thái đồng bộ: Ngoại tuyến',
  statusTitle: 'Ngoại tuyến',
  statusDescription: 'Thay đổi lưu trên máy và tự đẩy lên khi có mạng.',
  pendingLabel: 'Thay đổi chờ đồng bộ',
  pendingCount: '3',
  offlineHeading: 'Đã tải ngoại tuyến',
  offlineExamsLabel: 'Đề thi',
  offlineExamsCount: '2',
  offlineEbooksLabel: 'Sách',
  offlineEbooksCount: '1',
  offlineError: 'Không đọc được kho ngoại tuyến',
}

function Harness({ status = 'offline' as const, pendingChanges = 3 }) {
  const [open, setOpen] = useState(false)
  return (
    <SyncStatusPopover
      status={status}
      pendingChanges={pendingChanges}
      open={open}
      onOpenChange={setOpen}
      offline={{ status: 'ready', exams: 2, ebooks: 1 }}
      labels={LABELS}
    />
  )
}

describe('SyncStatusPopover', () => {
  it('hides completely when synced with zero pending changes', () => {
    const { container } = renderWithIntl(
      <SyncStatusPopover status="synced" pendingChanges={0} open={false} onOpenChange={() => {}} offline={{ status: 'idle' }} labels={LABELS} />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('opens a calm popover showing pending changes and offline exams/ebooks counts when offline', async () => {
    const user = userEvent.setup()
    renderWithIntl(<Harness status="offline" pendingChanges={3} />)
    await user.click(screen.getByRole('button', { name: LABELS.triggerLabel }))
    expect(await screen.findByText('Thay đổi chờ đồng bộ')).toBeInTheDocument()
    assertScreenContracts(document.body)
    expect(screen.getByText('Đề thi')).toBeInTheDocument()
    expect(screen.getByText('2')).toBeInTheDocument()
    expect(screen.getByText('Sách')).toBeInTheDocument()
    expect(screen.getByText('1')).toBeInTheDocument()
  })
})
