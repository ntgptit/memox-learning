import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { ExamAudio } from './exam-audio'

describe('ExamAudio while the file loads', () => {
  it('shows the loading bar and no restart button until the audio is ready', () => {
    const { container } = renderWithIntl(<ExamAudio src={undefined} rate={1} autoplay={false} />)
    expect(container.querySelector('[data-part="audio/wait"]')).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Nghe lại từ đầu' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Phát âm thanh' })).toBeDisabled()
  })

  it('offers restart once the file is ready', () => {
    const onStatusChange = vi.fn()
    const { container } = renderWithIntl(<ExamAudio src="https://media.example/a.mp3" rate={1} autoplay={false} onStatusChange={onStatusChange} />)
    expect(onStatusChange).toHaveBeenLastCalledWith('loading')
    const audio = container.querySelector('audio')
    if (audio === null) throw new Error('no audio element')
    fireEvent.loadedMetadata(audio)
    expect(container.querySelector('[data-part="audio/wait"]')).toBeNull()
    expect(screen.getByRole('button', { name: 'Nghe lại từ đầu' })).toBeEnabled()
    expect(onStatusChange).toHaveBeenLastCalledWith('ready')
  })
})

describe('ExamAudio when the file cannot be had', () => {
  it('says so and retries the address when the address could not be read', () => {
    const onRetry = vi.fn()
    const { container } = renderWithIntl(<ExamAudio src={undefined} unavailable onRetry={onRetry} rate={1} autoplay={false} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Không phát được âm thanh')
    expect(container.querySelector('[data-part="audio/wait"]')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('reloads the file and waits again after the audio element fails', () => {
    const { container } = renderWithIntl(<ExamAudio src="https://media.example/a.mp3" rate={1} autoplay={false} />)
    const audio = container.querySelector('audio')
    if (audio === null) throw new Error('no audio element')
    const load = vi.spyOn(audio, 'load').mockImplementation(() => {})
    fireEvent.error(audio)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(load).toHaveBeenCalledOnce()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(container.querySelector('[data-part="audio/wait"]')).not.toBeNull()
  })
})

describe('ExamAudio resume position', () => {
  it('seeks to resumeSeconds on metadata load and ignores pre-ready reset events', () => {
    const onPositionChange = vi.fn()
    const { container } = renderWithIntl(
      <ExamAudio src="https://media.example/a.mp3" resumeSeconds={42} rate={1} autoplay={false} onPositionChange={onPositionChange} />,
    )
    const audio = container.querySelector('audio')
    if (audio === null) throw new Error('no audio element')
    Object.defineProperty(audio, 'duration', { value: 120, configurable: true })

    fireEvent.timeUpdate(audio)
    fireEvent.pause(audio)
    expect(onPositionChange).not.toHaveBeenCalled()

    fireEvent.loadedMetadata(audio)
    expect(audio.currentTime).toBe(42)
    fireEvent.pause(audio)
    expect(onPositionChange).toHaveBeenCalledWith(42, true)
  })

  it('starts from startSeconds when resumeSeconds is at the end of the track', () => {
    const { container } = renderWithIntl(
      <ExamAudio src="https://media.example/a.mp3" startSeconds={5} resumeSeconds={119.5} rate={1} autoplay={false} />,
    )
    const audio = container.querySelector('audio')
    if (audio === null) throw new Error('no audio element')
    Object.defineProperty(audio, 'duration', { value: 120, configurable: true })
    fireEvent.loadedMetadata(audio)
    expect(audio.currentTime).toBe(5)
  })

  it('preserves live playback position across a mid-playback error and retry', () => {
    const { container } = renderWithIntl(
      <ExamAudio src="https://media.example/a.mp3" resumeSeconds={42} rate={1} autoplay={false} />,
    )
    const audio = container.querySelector('audio')
    if (audio === null) throw new Error('no audio element')
    Object.defineProperty(audio, 'duration', { value: 120, configurable: true })
    vi.spyOn(audio, 'load').mockImplementation(() => {})
    fireEvent.loadedMetadata(audio)
    audio.currentTime = 55
    fireEvent.error(audio)
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    audio.currentTime = 0
    fireEvent.loadedMetadata(audio)
    expect(audio.currentTime).toBe(55)
  })
})

describe('ExamAudio pro controls and strict play limit', () => {
  it('names the speed button by the speed now playing and marks that speed in the menu', async () => {
    const onRateChange = vi.fn()
    const { container } = renderWithIntl(<ExamAudio src="https://media.example/a.mp3" rate={1.25} rates={[1, 1.25, 1.5]} onRateChange={onRateChange} autoplay={false} />)
    const audio = container.querySelector('audio')
    if (audio === null) throw new Error('no audio element')
    Object.defineProperty(audio, 'duration', { value: 120, configurable: true })
    fireEvent.loadedMetadata(audio)
    const trigger = screen.getByRole('button', { name: 'Tốc độ phát: 1.25×' })
    await userEvent.click(trigger)
    expect(await screen.findByRole('menuitemradio', { name: '1.25×' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('menuitemradio', { name: '1.5×' })).toHaveAttribute('aria-checked', 'false')
    await userEvent.click(screen.getByRole('menuitemradio', { name: '1.5×' }))
    expect(onRateChange).toHaveBeenCalledWith(1.5)
  })

  it('supports -10s/+10s quick skip and A-B loop when enabled', () => {
    const { container } = renderWithIntl(
      <ExamAudio src="https://media.example/a.mp3" rate={1} autoplay={false} allowScrub allowLoop offlineReady />,
    )
    const audio = container.querySelector('audio')
    if (audio === null) throw new Error('no audio element')
    Object.defineProperty(audio, 'duration', { value: 120, configurable: true })
    fireEvent.loadedMetadata(audio)

    expect(screen.getByText('Ngoại tuyến')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tua tới 10 giây' }))
    expect(audio.currentTime).toBe(10)
    fireEvent.click(screen.getByRole('button', { name: 'Tua lùi 10 giây' }))
    expect(audio.currentTime).toBe(0)

    audio.currentTime = 10
    fireEvent.timeUpdate(audio)
    fireEvent.click(screen.getByRole('button', { name: 'Đặt điểm đầu A' }))
    audio.currentTime = 20
    fireEvent.timeUpdate(audio)
    fireEvent.click(screen.getByRole('button', { name: 'Đặt điểm cuối B' }))
    expect(screen.getByText(/Lặp 00:10–00:20/)).toBeInTheDocument()

    audio.currentTime = 21
    fireEvent.timeUpdate(audio)
    expect(audio.currentTime).toBe(10)

    fireEvent.click(screen.getByRole('button', { name: 'Tắt lặp A–B' }))
    expect(screen.queryByText(/Lặp 00:10–00:20/)).toBeNull()
  })

  it('adds up skips pressed faster than the screen redraws', () => {
    const { container } = renderWithIntl(<ExamAudio src="https://media.example/a.mp3" rate={1} autoplay={false} allowScrub />)
    const audio = container.querySelector('audio')
    if (audio === null) throw new Error('no audio element')
    Object.defineProperty(audio, 'duration', { value: 120, configurable: true })
    fireEvent.loadedMetadata(audio)
    const forward = screen.getByRole('button', { name: 'Tua tới 10 giây' })
    act(() => {
      forward.click()
      forward.click()
      forward.click()
    })
    expect(audio.currentTime).toBe(30)
  })

  it('skips from the pending target while the player still reports the old time', () => {
    const { container } = renderWithIntl(<ExamAudio src="https://media.example/a.mp3" rate={1} autoplay={false} allowScrub />)
    const audio = container.querySelector('audio')
    if (audio === null) throw new Error('no audio element')
    Object.defineProperty(audio, 'duration', { value: 120, configurable: true })
    fireEvent.loadedMetadata(audio)
    fireEvent.click(screen.getByRole('button', { name: 'Tua tới 10 giây' }))
    Object.defineProperty(audio, 'seeking', { value: true, configurable: true })
    audio.currentTime = 0
    fireEvent.timeUpdate(audio)
    fireEvent.click(screen.getByRole('button', { name: 'Tua tới 10 giây' }))
    expect(audio.currentTime).toBe(20)
    Object.defineProperty(audio, 'seeking', { value: false, configurable: true })
    fireEvent.seeked(audio)
    fireEvent.click(screen.getByRole('button', { name: 'Tua lùi 10 giây' }))
    expect(audio.currentTime).toBe(10)
  })

  it('disables replay once strict playLimit is reached', () => {
    const { container } = renderWithIntl(
      <ExamAudio src="https://media.example/a.mp3" rate={1} autoplay={false} playLimit={2} />,
    )
    const audio = container.querySelector('audio')
    if (audio === null) throw new Error('no audio element')
    Object.defineProperty(audio, 'duration', { value: 60, configurable: true })
    fireEvent.loadedMetadata(audio)

    expect(screen.getByText('Lượt nghe 0/2')).toBeInTheDocument()
    fireEvent.play(audio)
    expect(screen.getByText('Lượt nghe 1/2')).toBeInTheDocument()
    fireEvent.ended(audio)
    fireEvent.play(audio)
    fireEvent.ended(audio)
    expect(screen.getByText('Đã hết lượt nghe')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Phát âm thanh' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Nghe lại từ đầu' })).toBeDisabled()
  })
})

describe('ExamAudio when the app goes to the background', () => {
  const setVisibility = (state: DocumentVisibilityState) => {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  }

  const renderPlayer = (props: { playLimit?: number; onPositionChange?: (seconds: number, immediate: boolean) => void } = {}) => {
    const { container } = renderWithIntl(<ExamAudio src="https://media.example/a.mp3" rate={1} autoplay {...props} />)
    const audio = container.querySelector('audio')
    if (audio === null) throw new Error('no audio element')
    Object.defineProperty(audio, 'duration', { value: 120, configurable: true })
    let paused = true
    Object.defineProperty(audio, 'paused', { get: () => paused, configurable: true })
    const pause = vi.spyOn(audio, 'pause').mockImplementation(() => {
      paused = true
      fireEvent.pause(audio)
    })
    const start = () => {
      paused = false
      fireEvent.play(audio)
    }
    vi.spyOn(audio, 'play').mockImplementation(() => {
      start()
      return Promise.resolve()
    })
    fireEvent.loadedMetadata(audio)
    return { audio, pause, start }
  }

  afterEach(() => {
    Reflect.deleteProperty(document, 'visibilityState')
  })

  it('pauses, keeps the position and waits for the learner to press play', () => {
    const onPositionChange = vi.fn()
    const { audio, pause, start } = renderPlayer({ onPositionChange })
    start()
    audio.currentTime = 37
    act(() => setVisibility('hidden'))
    expect(pause).toHaveBeenCalledOnce()
    expect(onPositionChange).toHaveBeenLastCalledWith(37, true)

    act(() => setVisibility('visible'))
    expect(audio.paused).toBe(true)
    expect(audio.currentTime).toBe(37)
    expect(screen.getByRole('button', { name: 'Phát âm thanh' })).toBeEnabled()
  })

  it('does not spend another listen when the learner resumes', () => {
    const { audio, start } = renderPlayer({ playLimit: 2 })
    start()
    act(() => setVisibility('hidden'))
    act(() => setVisibility('visible'))
    fireEvent.click(screen.getByRole('button', { name: 'Phát âm thanh' }))
    expect(audio.paused).toBe(false)
    expect(screen.getByText('Lượt nghe 1/2')).toBeInTheDocument()
  })

  it('stops a file that starts by itself while hidden and spends no listen', () => {
    const { audio, start } = renderPlayer({ playLimit: 2 })
    act(() => setVisibility('hidden'))
    start()
    expect(audio.paused).toBe(true)
    expect(screen.getByText('Lượt nghe 0/2')).toBeInTheDocument()
  })

  it('does not report a failure when hiding interrupts a pending play', async () => {
    const { audio } = renderPlayer()
    vi.spyOn(audio, 'play').mockRejectedValue(new DOMException('interrupted by pause', 'AbortError'))
    await act(async () => screen.getByRole('button', { name: 'Phát âm thanh' }).click())
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
