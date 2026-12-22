import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { resetToasts, useToasts } from '@/shared/hooks/use-toast'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { AdminAudioManagerData } from '../domain/ebook-admin-models'

import { AdminEbookAudioScreen } from './admin-ebook-audio-screen'

const mockLoadAudioTracks = vi.fn()
const mockAttachAudioTrackMedia = vi.fn()
const mockUpsertAudioTrackSlot = vi.fn()
const mockUploadMedia = vi.fn()
const mockPublishMedia = vi.fn()

vi.mock('@/infrastructure/supabase/client', () => ({
  getSupabaseClient: () => ({}),
}))

vi.mock('../data/ebook-admin-api', async () => {
  const actual = await vi.importActual<typeof import('../data/ebook-admin-api')>('../data/ebook-admin-api')
  return {
    ...actual,
    loadAdminAudioTracks: (...args: unknown[]) => mockLoadAudioTracks(...args),
    attachAudioTrackMedia: (...args: unknown[]) => mockAttachAudioTrackMedia(...args),
    upsertAudioTrackSlot: (...args: unknown[]) => mockUpsertAudioTrackSlot(...args),
  }
})

vi.mock('@/features/media', async () => {
  const actual = await vi.importActual<typeof import('@/features/media')>('@/features/media')
  return {
    ...actual,
    uploadMedia: (...args: unknown[]) => mockUploadMedia(...args),
    publishMedia: (...args: unknown[]) => mockPublishMedia(...args),
  }
})

function makeAudioData(trackStatus: 'pending' | 'published' = 'pending'): AdminAudioManagerData {
  return {
    book: {
      id: 'eb-1',
      seriesId: 'ser-1',
      slug: 'korean-general-1',
      title: 'Tiếng Hàn tổng hợp · Sơ cấp 1',
      level: 'A1',
      templateKey: 'korean-general/book-1',
      fidelityTier: 'crafted',
      sourceLanguageId: 5,
      coverMediaId: null,
      accessMode: 'public_authenticated',
      status: 'published',
      updatedAt: '2026-12-10T00:00:00Z',
    },
    chapters: [
      {
        id: 'ch-1',
        ebookId: 'eb-1',
        chapterNumber: 1,
        title: '제1과 소개',
        pageLabelRange: '31–50',
        status: 'published',
        publishedRevisionId: 'rev-1',
        publishedRevisionNumber: 1,
        updatedAt: '2026-12-10T00:00:00Z',
      },
    ],
    tracks: [
      {
        id: 'eb-1:cd1-track-05',
        ebookId: 'eb-1',
        chapterId: 'ch-1',
        trackKey: 'cd1-track-05',
        label: 'CD1 Track 05',
        mediaAssetId: trackStatus === 'published' ? 'media-audio-5' : null,
        durationMs: trackStatus === 'published' ? 45000 : null,
        status: trackStatus,
        updatedAt: '2026-12-10T00:00:00Z',
      },
    ],
  }
}

function ToastProbe() {
  const toasts = useToasts()
  return (
    <div data-testid="toasts">
      {toasts.map((item) => (
        <span key={item.id} data-toast-type={item.type}>
          {item.title}
        </span>
      ))}
    </div>
  )
}

describe('AdminEbookAudioScreen', () => {
  beforeEach(() => {
    resetToasts()
    vi.clearAllMocks()
    mockUploadMedia.mockResolvedValue('media-audio-5')
    mockPublishMedia.mockResolvedValue(undefined)
    mockAttachAudioTrackMedia.mockResolvedValue('eb-1:cd1-track-05')
    mockUpsertAudioTrackSlot.mockResolvedValue('eb-1:cd1-track-06')
  })

  it('lists pending track, uploads MP3 with EB12 context, publishes media, and attaches via RPC', async () => {
    mockLoadAudioTracks
      .mockResolvedValueOnce(makeAudioData('pending'))
      .mockResolvedValueOnce(makeAudioData('published'))

    const { container } = await renderWithRouter(<AdminEbookAudioScreen ebookId="eb-1" />)
    await screen.findAllByText('cd1-track-05')
    assertScreenContracts(container)
    expect(screen.getAllByText('Đang chờ MP3').length).toBeGreaterThan(0)

    const fileInputs = screen.getAllByLabelText('Gắn MP3 cd1-track-05')
    const mp3 = new File(['audio-bytes'], 'cd1-track-05.mp3', { type: 'audio/mpeg' })
    fireEvent.change(fileInputs[0]!, { target: { files: [mp3] } })

    await waitFor(() => {
      expect(mockUploadMedia).toHaveBeenCalledWith(expect.anything(), mp3, 'cd1-track-05.mp3', {
        context: { module: 'ebooks', entityType: 'ebook', entityId: 'eb-1' },
      })
      expect(mockPublishMedia).toHaveBeenCalledWith(expect.anything(), 'media-audio-5')
      expect(mockAttachAudioTrackMedia).toHaveBeenCalledWith(expect.anything(), {
        ebookId: 'eb-1',
        trackKey: 'cd1-track-05',
        mediaAssetId: 'media-audio-5',
        durationMs: null,
      })
    })

    await waitFor(() => {
      expect(screen.getAllByText('Đã gắn MP3').length).toBeGreaterThan(0)
    })
  })

  it('asks ConfirmDialog before detaching a published audio track back to pending', async () => {
    const user = userEvent.setup()
    mockLoadAudioTracks
      .mockResolvedValueOnce(makeAudioData('published'))
      .mockResolvedValueOnce(makeAudioData('pending'))

    await renderWithRouter(<AdminEbookAudioScreen ebookId="eb-1" />)
    await screen.findAllByText('Đã gắn MP3')

    const detachButtons = screen.getAllByRole('button', { name: 'Gỡ MP3' })
    await user.click(detachButtons[0]!)

    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText('Gỡ tệp âm thanh khỏi slot này?')).toBeInTheDocument()
    expect(mockAttachAudioTrackMedia).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole('button', { name: 'Gỡ âm thanh' }))

    await waitFor(() => {
      expect(mockAttachAudioTrackMedia).toHaveBeenCalledWith(expect.anything(), {
        ebookId: 'eb-1',
        trackKey: 'cd1-track-05',
        mediaAssetId: null,
        durationMs: null,
      })
    })
  })

  it('reports error toast when batch MP3 upload partially fails', async () => {
    const multiData: AdminAudioManagerData = {
      ...makeAudioData('pending'),
      tracks: [
        ...makeAudioData('pending').tracks,
        {
          id: 'eb-1:cd1-track-06',
          ebookId: 'eb-1',
          chapterId: 'ch-1',
          trackKey: 'cd1-track-06',
          label: 'CD1 Track 06',
          mediaAssetId: null,
          durationMs: null,
          status: 'pending',
          updatedAt: '2026-12-10T00:00:00Z',
        },
      ],
    }
    mockLoadAudioTracks.mockResolvedValue(multiData)
    mockUploadMedia
      .mockResolvedValueOnce('media-audio-5')
      .mockRejectedValueOnce(new Error('network error'))

    await renderWithRouter(
      <>
        <AdminEbookAudioScreen ebookId="eb-1" />
        <ToastProbe />
      </>,
    )
    await screen.findAllByText('cd1-track-05')

    const batchInput = screen.getByLabelText('Tải hàng loạt MP3 tự khớp tên', { selector: 'input' })
    const f5 = new File(['a'], 'cd1-track-05.mp3', { type: 'audio/mpeg' })
    const f6 = new File(['b'], 'cd1-track-06.mp3', { type: 'audio/mpeg' })
    fireEvent.change(batchInput, { target: { files: [f5, f6] } })

    await waitFor(() => {
      const toast = screen.getByText(/Đã gắn 1 tệp MP3; 1 tệp lỗi tải lên/i)
      expect(toast).toHaveAttribute('data-toast-type', 'error')
    })
  })
})
