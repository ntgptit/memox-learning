import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { AudioView, type AudioViewProps } from './audio-view'

function setup(overrides: Partial<AudioViewProps> = {}) {
  const props: AudioViewProps = {
    canSpeak: true,
    autoRead: true,
    rate: 1,
    rates: [0.75, 1, 1.25],
    voices: [{ code: 'ko', name: 'Tiếng Hàn', options: [{ value: 'v1', label: 'Yuna' }], chosen: null }],
    rules: ['round', 'curly', 'box', 'angle'],
    skipRules: ['round'],
    pauseMs: 2000,
    pauseBetweenCardsMs: 500,
    pauseChoices: [0, 500, 1000, 2000],
    repeat: true,
    onAutoRead: vi.fn(),
    onRate: vi.fn(),
    onSample: vi.fn(),
    onVoice: vi.fn(),
    onVoiceTest: vi.fn(),
    onSkipRule: vi.fn(),
    onPause: vi.fn(),
    onPauseBetweenCards: vi.fn(),
    onRepeat: vi.fn(),
    ...overrides,
  }
  const { container } = renderWithIntl(
    <div className="flex flex-col gap-6">
      <AudioView {...props} />
    </div>,
  )
  assertScreenContracts(container)
  return props
}

describe('AudioView (SCR-C-SETTINGS-AUDIO)', () => {
  it('reads a language in its voice from the listen button, only when the device has a voice for it (ACT-C-SETTINGS-AUDIO-VOICE)', async () => {
    const user = userEvent.setup()
    const props = setup({
      voices: [
        { code: 'ko', name: 'Tiếng Hàn', options: [{ value: 'v1', label: 'Yuna' }], chosen: null },
        { code: 'ja', name: 'Tiếng Nhật', options: [], chosen: null },
      ],
    })
    await user.click(screen.getByRole('button', { name: 'Nghe thử Tiếng Hàn' }))
    expect(props.onVoiceTest).toHaveBeenCalledWith(expect.objectContaining({ code: 'ko', name: 'Tiếng Hàn' }))
    expect(screen.queryByRole('button', { name: 'Nghe thử Tiếng Nhật' })).toBeNull()
  })

  it('saves the reading speed and plays a sample (ACT-C-SETTINGS-AUDIO-RATE)', async () => {
    const user = userEvent.setup()
    const props = setup()
    await user.click(screen.getByRole('combobox', { name: 'Tốc độ đọc' }))
    await user.click(await screen.findByRole('option', { name: 'x1,25' }))
    expect(props.onRate).toHaveBeenCalledWith(1.25)
    await user.click(screen.getByRole('button', { name: 'Nghe thử' }))
    expect(props.onSample).toHaveBeenCalledTimes(1)
  })

  it('picks a voice per deck language (ACT-C-SETTINGS-AUDIO-VOICE)', async () => {
    const user = userEvent.setup()
    const props = setup()
    await user.click(screen.getByRole('combobox', { name: 'Tiếng Hàn' }))
    await user.click(await screen.findByRole('option', { name: 'Yuna' }))
    expect(props.onVoice).toHaveBeenCalledWith('ko', 'v1')
  })

  it('locks a language without a voice on this device and says so (ST-C-SETTINGS-AUDIO-NO-VOICES)', () => {
    setup({ voices: [{ code: 'ko', name: 'Tiếng Hàn', options: [], chosen: null }] })
    expect(screen.getByText('Thiết bị này chưa có giọng đọc cho ngôn ngữ này.')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Tiếng Hàn' })).toHaveAttribute('data-disabled')
  })

  it('saves Auto play’s repeat (ACT-C-SETTINGS-AUDIO-AUTOPLAY)', async () => {
    const user = userEvent.setup()
    const props = setup()
    await user.click(screen.getByRole('switch', { name: 'Phát lại từ đầu' }))
    expect(props.onRepeat).toHaveBeenCalledWith(false)
  })
})
