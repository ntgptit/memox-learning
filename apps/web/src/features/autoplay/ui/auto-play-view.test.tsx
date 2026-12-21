import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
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
})
