import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import { CardFontButton, SpeechRateButton } from './session-tools'

describe('the tools of a session bar (BR §2.5)', () => {
  it('steps the reading speed to the next one, back to the first after the last', () => {
    const onChange = vi.fn()
    const { rerender } = renderWithIntl(<SpeechRateButton rate={1} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: /Tốc độ đọc/ }))
    expect(onChange).toHaveBeenLastCalledWith(1.25)
    rerender(<SpeechRateButton rate={1.5} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: /Tốc độ đọc/ }))
    expect(onChange).toHaveBeenLastCalledWith(0.75)
  })

  it('shows the first-time speed tip under the button, never opens it on a press, and closes it on any key (ST-C-LEARN-SPEECH-RATE-HINT)', async () => {
    const onDismiss = vi.fn()
    const onChange = vi.fn()
    const { rerender } = renderWithIntl(<SpeechRateButton rate={1} onChange={onChange} hint={{ shown: false, onDismiss }} />)
    fireEvent.click(screen.getByRole('button', { name: /Tốc độ đọc/ }))
    expect(screen.queryByText('Chạm để chọn tốc độ đọc')).toBeNull()
    rerender(<SpeechRateButton rate={1} onChange={onChange} hint={{ shown: true, onDismiss }} />)
    expect(await screen.findByText('Chạm để chọn tốc độ đọc')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'a' })
    expect(onDismiss).toHaveBeenCalled()
  })

  it('opens the card text size as a bottom sheet on a phone, one slider per language (SCR-C-CARD-FONT)', async () => {
    renderWithIntl(<CardFontButton languages={['ko', 'vi', 'ko']} modifierOf={() => 0} onChange={vi.fn()} disabled={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'Cỡ chữ thẻ' }))
    const sheet = await screen.findByRole('dialog', { name: 'Cỡ chữ thẻ' })
    assertScreenContracts(sheet)
    expect(within(sheet).getAllByText(/^Cỡ chữ Tiếng (Hàn|Việt)$/)).toHaveLength(2)
    expect(within(sheet).getByRole('button', { name: 'Đóng' })).toBeInTheDocument()
  })

  it('draws one thumb per language slider, named after the language', async () => {
    renderWithIntl(<CardFontButton languages={['ko', 'vi']} modifierOf={() => 0} onChange={vi.fn()} disabled={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'Cỡ chữ thẻ' }))
    const sheet = await screen.findByRole('dialog', { name: 'Cỡ chữ thẻ' })
    const thumbs = [...sheet.querySelectorAll('input[type="range"]')]
    expect(thumbs).toHaveLength(2)
    expect(thumbs.map((thumb) => thumb.getAttribute('aria-label'))).toEqual(['Cỡ chữ Tiếng Hàn', 'Cỡ chữ Tiếng Việt'])
  })

  describe('from md', () => {
    const matchMedia = window.matchMedia
    beforeEach(() => {
      window.matchMedia = (query: string) => ({ ...matchMedia(query), matches: query === '(min-width: 48rem)' })
    })
    afterEach(() => {
      window.matchMedia = matchMedia
    })

    it('opens the card text size as a popover next to its button', async () => {
      renderWithIntl(<CardFontButton languages={['ko', 'vi']} modifierOf={() => 0} onChange={vi.fn()} disabled={false} />)
      fireEvent.click(screen.getByRole('button', { name: 'Cỡ chữ thẻ' }))
      const popover = await screen.findByRole('dialog', { name: 'Cỡ chữ thẻ' })
      assertScreenContracts(popover)
      expect(within(popover).getAllByText(/^Cỡ chữ Tiếng (Hàn|Việt)$/)).toHaveLength(2)
      expect(within(popover).queryByRole('button', { name: 'Đóng' })).not.toBeInTheDocument()
    })
  })
})
