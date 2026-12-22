import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { RecallGame } from './recall-game'
import { SessionFrame } from './session-frame'

describe('SessionFrame (S07–S14)', () => {
  it('keeps the bar with ×, the title and the progress at the top while the page scrolls (kit.css .fbar is sticky)', async () => {
    const onExit = vi.fn()
    renderWithIntl(
      <SessionFrame title="Bộ Sơ cấp 1" exitLabel="Thoát phiên học" onExit={onExit} counter="4 trên 10" progress={40} progressLabel="Tiến độ">
        <p>Thẻ</p>
      </SessionFrame>,
    )
    const bar = screen.getByRole('banner')
    expect(bar.closest('[data-slot="session-frame"]')).toHaveClass('bg-surface-tint')
    expect(bar).toHaveAttribute('data-slot', 'sticky-bar')
    expect(bar).toHaveAttribute('data-side', 'top')
    expect(bar).toHaveClass('sticky', 'top-0', 'bg-background/92', 'backdrop-blur-md')
    expect(bar).toContainElement(screen.getByRole('heading', { level: 1, name: 'Bộ Sơ cấp 1' }))
    expect(bar).toContainElement(screen.getByRole('progressbar', { name: 'Tiến độ' }))
    await userEvent.click(screen.getByRole('button', { name: 'Thoát phiên học' }))
    expect(onExit).toHaveBeenCalled()
  })

  it('satisfies screen DOM contracts for an active study game inside FocusPageShell', () => {
    const face = (text: string, lang: string) => ({ text, lang, dir: 'ltr' as const, languageLabel: lang.toUpperCase() })
    const { container } = renderWithIntl(
      <SessionFrame title="Ôn tập: Business English" exitLabel="Thoát phiên học" onExit={vi.fn()} counter="1 trên 3" progress={33} progressLabel="Tiến độ">
        <RecallGame card={{ cardId: 'c1', front: face('negotiate', 'en'), back: face('đàm phán', 'vi') }} deckName="Business English" position="Thẻ 1 trên 3" timerSeconds={10} onAnswer={vi.fn()} onSpeak={vi.fn()} />
      </SessionFrame>,
    )
    assertScreenContracts(container)
  })
})
