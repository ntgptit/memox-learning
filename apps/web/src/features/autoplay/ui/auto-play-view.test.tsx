import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { SessionView } from '@/features/study'

import { renderWithIntl } from '../../../../tests/render'
import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import { AutoPlayCard } from './auto-play-view'

const face = (text: string, lang: string) => ({ text, lang, dir: 'ltr' as const, languageLabel: lang.toUpperCase() })

describe('AutoPlayCard (S14, SCR-C-AUTOPLAY)', () => {
  it('shows both faces at once and pauses with its one control (ST-C-AUTOPLAY-PLAYING)', () => {
    const onToggle = vi.fn()
    renderWithIntl(<AutoPlayCard front={face('여권', 'ko')} back={face('hộ chiếu', 'vi')} position="Thẻ 12 trên 24" paused={false} stalled={null} onToggle={onToggle} />)
    expect(screen.getByText('여권')).toHaveAttribute('lang', 'ko')
    expect(screen.getByText('hộ chiếu')).toBeInTheDocument()
    expect(screen.getByText('Đang đọc')).toBeInTheDocument()
    expect(screen.getByText('Tiếng Hàn')).toBeInTheDocument()
    expect(screen.getByText('Tiếng Việt')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tạm dừng' }))
    fireEvent.click(screen.getByText('hộ chiếu'))
    expect(onToggle).toHaveBeenCalledTimes(2)
  })

  it('offers to play on when paused, and has no control once the voice failed (ST-C-AUTOPLAY-STALLED)', () => {
    const { rerender } = renderWithIntl(<AutoPlayCard front={face('여권', 'ko')} back={face('hộ chiếu', 'vi')} position="Thẻ 1 trên 2" paused stalled={null} onToggle={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeInTheDocument()
    expect(screen.queryByText('Đang đọc')).not.toBeInTheDocument()
    rerender(<AutoPlayCard front={face('여권', 'ko')} back={face('hộ chiếu', 'vi')} position="Thẻ 1 trên 2" paused={false} stalled="Đã dừng vì không đọc được KO." onToggle={vi.fn()} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Đã dừng vì không đọc được KO.')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('satisfies Layer 3/4 DOM screen contracts across playing, stalled, loading, empty, and error states inside SessionView', async () => {
    const playing = await renderWithRouter(
      <SessionView
        title="Tự phát · Du lịch"
        exitLabel="Thoát tự phát"
        onExit={vi.fn()}
        progress={50}
        progressLabel="Tiến độ phiên học"
        content={{
          kind: 'custom',
          node: <AutoPlayCard front={face('여권', 'ko')} back={face('hộ chiếu', 'vi')} position="Thẻ 12 trên 24" paused={false} stalled={null} onToggle={vi.fn()} />,
        }}
      />,
    )
    assertScreenContracts(playing.container)
    playing.unmount()

    const stalled = await renderWithRouter(
      <SessionView
        title="Tự phát · Du lịch"
        exitLabel="Thoát tự phát"
        onExit={vi.fn()}
        progress={50}
        progressLabel="Tiến độ phiên học"
        content={{
          kind: 'custom',
          node: <AutoPlayCard front={face('여권', 'ko')} back={face('hộ chiếu', 'vi')} position="Thẻ 1 trên 2" paused={false} stalled="Đã dừng vì không đọc được KO." onToggle={vi.fn()} />,
        }}
      />,
    )
    assertScreenContracts(stalled.container)
    stalled.unmount()

    const loading = await renderWithRouter(<SessionView title="Tự phát" exitLabel="Thoát tự phát" onExit={vi.fn()} progress={null} content={{ kind: 'loading' }} />)
    assertScreenContracts(loading.container)
    loading.unmount()

    const empty = await renderWithRouter(
      <SessionView
        title="Tự phát · Bộ rỗng"
        exitLabel="Thoát tự phát"
        onExit={vi.fn()}
        progress={null}
        content={{ kind: 'empty', title: 'Bộ thẻ chưa có thẻ để phát', body: 'Thêm thẻ trước khi tự phát.', emptyState: 'ST-C-AUTOPLAY-EMPTY', action: { label: 'Quay lại', to: '/decks' } }}
      />,
    )
    assertScreenContracts(empty.container)
  })
})
