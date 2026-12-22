import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../tests/render'
import { assertScreenContracts } from '../../../tests/ui-contracts'

import { SpeechProblemDialog } from './speech-problem-dialog'

class FakeUtterance {
  lang = ''
  rate = 1
  voice: unknown = null
  onend: (() => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
  readonly text: string
  constructor(text: string) {
    this.text = text
  }
}

function renderDialog() {
  const root = createRootRoute({ component: () => <SpeechProblemDialog /> })
  const settings = createRoute({ getParentRoute: () => root, path: '/settings/$group', component: () => <p>Cài đặt</p> })
  const router = createRouter({ routeTree: root.addChildren([settings]), history: createMemoryHistory({ initialEntries: ['/'] }) })
  renderWithIntl(<RouterProvider router={router} />)
  return router
}

describe('SpeechProblemDialog', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('says nothing for a language without a voice (Q-AU5), and leads to the voice settings when a voice fails', async () => {
    const spoken: FakeUtterance[] = []
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    vi.stubGlobal('speechSynthesis', { speak: (utterance: FakeUtterance) => spoken.push(utterance), cancel: vi.fn(), getVoices: () => [{ voiceURI: 'en-a', name: 'Anna', lang: 'en-US' }] })
    const { speak } = await import('@/shared/lib/speech')
    const router = renderDialog()
    await act(async () => void (await router.load()))

    act(() => void speak('lá', 'vi-VN'))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    act(() => void speak('leaf', 'en-US'))
    act(() => spoken.at(-1)?.onerror?.({ error: 'synthesis-failed' }))
    const dialog = await screen.findByRole('alertdialog')
    assertScreenContracts(dialog)
    expect(dialog).toHaveTextContent('Không đọc được')
    expect(dialog).toHaveTextContent('gặp lỗi')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Mở cài đặt giọng đọc' }))
    expect(router.state.location.pathname).toBe('/settings/audio')
  })

  it('opens for a voice that failed every time, not while it is already open (Q-AU1)', async () => {
    const spoken: FakeUtterance[] = []
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    vi.stubGlobal('speechSynthesis', { speak: (utterance: FakeUtterance) => spoken.push(utterance), cancel: vi.fn(), getVoices: () => [{ voiceURI: 'vi-a', name: 'Linh', lang: 'vi-VN' }] })
    const { speak } = await import('@/shared/lib/speech')
    const router = renderDialog()
    await act(async () => void (await router.load()))
    const fail = () => {
      act(() => void speak('lá', 'vi-VN'))
      act(() => spoken.at(-1)?.onerror?.({ error: 'synthesis-failed' }))
    }

    fail()
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Không đọc được')
    fail()
    expect(screen.getAllByRole('alertdialog')).toHaveLength(1)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Đóng' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    fail()
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
  })

  it('does not open while the page is in the background (AC-AU4c)', async () => {
    const spoken: FakeUtterance[] = []
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    vi.stubGlobal('speechSynthesis', { speak: (utterance: FakeUtterance) => spoken.push(utterance), cancel: vi.fn(), getVoices: () => [{ voiceURI: 'vi-a', name: 'Linh', lang: 'vi-VN' }] })
    const { speak } = await import('@/shared/lib/speech')
    const router = renderDialog()
    await act(async () => void (await router.load()))
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    act(() => void speak('lá', 'vi-VN'))
    act(() => spoken.at(-1)?.onerror?.({ error: 'synthesis-failed' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    visibility.mockRestore()
  })
})
