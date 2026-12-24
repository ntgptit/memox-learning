import { getVolumeManifest, loadVolumeDefinition } from '@memox/ebook-templates/registry'
import { formatMinTemplateVersion, type EbookChapterDocument } from '@memox/ebook-templates/schema'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetToasts, useToasts } from '@/shared/hooks/use-toast'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import { computeCandidateHash } from '../domain/candidate-hash'
import type { AdminChapterStudioData } from '../domain/ebook-admin-models'

import { AdminEbookChapterScreen } from './admin-ebook-chapter-screen'

const mockLoadStudio = vi.fn()
const mockLoadMediaStatuses = vi.fn()
const mockSaveDraft = vi.fn()
const mockPublishRevision = vi.fn()
const mockPublishMedia = vi.fn()
const mockUploadMedia = vi.fn()
const mockReadMediaUrl = vi.fn()
const volumeLoad = vi.hoisted(() => ({ hold: null as Promise<void> | null }))

vi.mock('@memox/ebook-templates/registry', async () => {
  const actual = await vi.importActual<typeof import('@memox/ebook-templates/registry')>('@memox/ebook-templates/registry')
  return {
    ...actual,
    loadVolumeDefinition: async (templateKey: string) => {
      if (volumeLoad.hold !== null) await volumeLoad.hold
      return actual.loadVolumeDefinition(templateKey)
    },
  }
})

vi.mock('@/infrastructure/supabase/client', () => ({
  getSupabaseClient: () => ({}),
}))

vi.mock('../data/ebook-admin-api', async () => {
  const actual = await vi.importActual<typeof import('../data/ebook-admin-api')>('../data/ebook-admin-api')
  return {
    ...actual,
    loadAdminChapterStudio: (...args: unknown[]) => mockLoadStudio(...args),
    loadMediaAssetStatuses: (...args: unknown[]) => mockLoadMediaStatuses(...args),
    saveChapterDraft: (...args: unknown[]) => mockSaveDraft(...args),
    publishChapterRevision: (...args: unknown[]) => mockPublishRevision(...args),
  }
})

vi.mock('@/features/media', async () => {
  const actual = await vi.importActual<typeof import('@/features/media')>('@/features/media')
  return {
    ...actual,
    uploadMedia: (...args: unknown[]) => mockUploadMedia(...args),
    publishMedia: (...args: unknown[]) => mockPublishMedia(...args),
    readMediaUrl: (...args: unknown[]) => mockReadMediaUrl(...args),
  }
})

const ASSET_ID = '00000000-0000-4000-8000-0000000fa001'
const MIN_TEMPLATE_VERSION = formatMinTemplateVersion(getVolumeManifest('korean-general/book-1')!.templateVersion)

const PURE_DOC: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'korean-general/book-1',
  direction: 'ltr',
  pages: [
    {
      pageId: 'u1-p01',
      pageOrder: 1,
      pageLabel: '31',
      side: 'right',
      pageKind: 'vocab-page',
      blocks: [
        {
          blockId: 'u1-b01',
          kind: 'illustration',
          payload: { assetId: ASSET_ID, alt: '교실' },
        },
        {
          blockId: 'u1-b02',
          kind: 'exercise-choice',
          exerciseVersion: 1,
          payload: {
            prompt: '알맞은 것을 고르십시오.',
            audioCue: { cueId: 'u1-c-1', trackKey: 'cd1-track-01', label: 'CD1 Track 01' },
            items: [
              {
                itemId: 'u1-i-1',
                prompt: '김서연 씨는 한국 사람입니다.',
                options: [
                  { optionId: 'u1-o-1', label: 'O' },
                  { optionId: 'u1-o-2', label: 'X' },
                ],
                correctOptionIds: ['u1-o-1'],
              },
            ],
          },
        },
      ],
    },
  ],
}

const PURE_TRANSLATIONS = { vi: { 'block:u1-b02': 'Chọn đáp án đúng.' } }

function makeStudio(candidateHash: string): AdminChapterStudioData {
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
      status: 'draft',
      updatedAt: '2026-12-10T00:00:00Z',
    },
    chapter: {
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
    draft: {
      chapterId: 'ch-1',
      schemaVersion: 1,
      minTemplateVersion: MIN_TEMPLATE_VERSION,
      documentJson: PURE_DOC,
      draftTranslationsJson: PURE_TRANSLATIONS,
      mediaAssetIds: [ASSET_ID],
      candidateHash,
      updatedAt: '2026-12-10T00:00:00Z',
    },
    publishedRevision: {
      id: 'rev-1',
      chapterId: 'ch-1',
      revisionNumber: 1,
      templateKey: 'korean-general/book-1',
      schemaVersion: 1,
      minTemplateVersion: MIN_TEMPLATE_VERSION,
      documentJson: PURE_DOC,
      mediaAssetIds: [ASSET_ID],
      contentHash: candidateHash,
      publishedAt: '2026-12-09T00:00:00Z',
    },
    revisionDocuments: [PURE_DOC],
    publishedTranslationsByLangId: { 2: PURE_TRANSLATIONS.vi },
    translations: [{ ebookId: 'eb-1', languageId: 2, status: 'published', position: 1 }],
    languages: [
      { id: 2, code: 'vi', name: 'Vietnamese' },
      { id: 5, code: 'ko', name: 'Korean' },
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

beforeAll(async () => {
  await loadVolumeDefinition('korean-general/book-1')
})

describe('AdminEbookChapterScreen', () => {
  let matchingHash = ''

  beforeEach(async () => {
    resetToasts()
    vi.clearAllMocks()
    volumeLoad.hold = null
    matchingHash = await computeCandidateHash({
      schemaVersion: 1,
      minTemplateVersion: MIN_TEMPLATE_VERSION,
      document: PURE_DOC,
      translations: PURE_TRANSLATIONS,
      mediaAssetIds: [ASSET_ID],
    })
    mockLoadStudio.mockResolvedValue(makeStudio(matchingHash))
    mockLoadMediaStatuses.mockResolvedValue({ [ASSET_ID]: 'draft' })
    mockReadMediaUrl.mockResolvedValue('https://cdn.example.com/img.png')
    mockSaveDraft.mockResolvedValue(undefined)
    mockPublishMedia.mockResolvedValue(undefined)
    mockPublishRevision.mockResolvedValue('rev-2')
  })

  it('blocks save and publish when Vietnamese diacritics leak into source JSON', async () => {
    const { container } = await renderWithRouter(<AdminEbookChapterScreen ebookId="eb-1" chapterId="ch-1" />)
    await screen.findByText('제1과 소개')
    assertScreenContracts(container)

    const sourceArea = screen.getAllByRole('textbox')[0]!
    const leakyDoc = structuredClone(PURE_DOC)
    const choice = leakyDoc.pages[0]!.blocks[1]!
    if (choice.kind === 'exercise-choice') choice.payload.prompt = 'Chọn đáp án đúng'

    fireEvent.change(sourceArea, { target: { value: JSON.stringify(leakyDoc) } })

    expect(await screen.findByText(/Phát hiện dấu tiếng Việt trong nguồn/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lưu bản nháp' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Xuất bản phiên bản mới' })).toBeDisabled()
  })

  it('blocks publish when exercise answers change without bumping exerciseVersion', async () => {
    renderWithRouter(<AdminEbookChapterScreen ebookId="eb-1" chapterId="ch-1" />)
    await screen.findByText('제1과 소개')

    const sourceArea = screen.getAllByRole('textbox')[0]!
    const mutated = structuredClone(PURE_DOC)
    const choice = mutated.pages[0]!.blocks[1]!
    if (choice.kind === 'exercise-choice') choice.payload.items![0]!.correctOptionIds = ['u1-o-2']

    fireEvent.change(sourceArea, { target: { value: JSON.stringify(mutated) } })

    expect(await screen.findByText(/chưa tăng exerciseVersion/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Xuất bản phiên bản mới' })).toBeDisabled()
  })

  it('keeps save and publish disabled until the template volume has loaded', async () => {
    const user = userEvent.setup()
    let releaseVolume: () => void = () => {}
    volumeLoad.hold = new Promise<void>((resolve) => {
      releaseVolume = resolve
    })
    mockLoadStudio.mockResolvedValueOnce(makeStudio('outdated-server-hash'))

    renderWithRouter(<AdminEbookChapterScreen ebookId="eb-1" chapterId="ch-1" />)
    await screen.findByText('제1과 소개')

    const saveBtn = screen.getByRole('button', { name: 'Lưu bản nháp' })
    expect(saveBtn).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Xuất bản phiên bản mới' })).toBeDisabled()
    await user.click(saveBtn)
    expect(mockSaveDraft).not.toHaveBeenCalled()

    releaseVolume()
    await waitFor(() => expect(saveBtn).toBeEnabled())
    await user.click(saveBtn)
    await waitFor(() => expect(mockSaveDraft).toHaveBeenCalledTimes(1))
  })

  it('requires saving draft first and never silently calls saveChapterDraft inside publish', async () => {
    const user = userEvent.setup()
    mockLoadStudio.mockResolvedValueOnce(makeStudio('outdated-server-hash'))

    renderWithRouter(<AdminEbookChapterScreen ebookId="eb-1" chapterId="ch-1" />)
    await screen.findByText('제1과 소개')

    await waitFor(() => {
      expect(screen.getByText(/Hãy lưu bản nháp trước khi xuất bản/i)).toBeInTheDocument()
    })
    const publishBtn = screen.getByRole('button', { name: 'Xuất bản phiên bản mới' })
    expect(publishBtn).toBeDisabled()

    const saveBtn = screen.getByRole('button', { name: 'Lưu bản nháp' })
    await waitFor(() => expect(saveBtn).toBeEnabled())
    await user.click(saveBtn)
    await waitFor(() => {
      expect(mockSaveDraft).toHaveBeenCalledTimes(1)
      expect(publishBtn).toBeEnabled()
    })

    await user.click(publishBtn)
    await waitFor(() => {
      expect(mockPublishRevision).toHaveBeenCalledTimes(1)
    })
    expect(mockSaveDraft).toHaveBeenCalledTimes(1)
  })

  it('re-checks fresh media statuses on publish, publishes draft media, and sends deterministic idempotencyKey across retries', async () => {
    const user = userEvent.setup()
    mockLoadMediaStatuses
      .mockResolvedValueOnce({})
      .mockResolvedValue({ [ASSET_ID]: 'draft' })
    mockPublishRevision
      .mockRejectedValueOnce(new Error('network dropped'))
      .mockResolvedValueOnce('rev-2')

    renderWithRouter(<AdminEbookChapterScreen ebookId="eb-1" chapterId="ch-1" />)
    await screen.findByText('제1과 소개')

    const publishBtn = screen.getByRole('button', { name: 'Xuất bản phiên bản mới' })
    await waitFor(() => expect(publishBtn).toBeEnabled())

    await user.click(publishBtn)
    await waitFor(() => expect(mockPublishRevision).toHaveBeenCalledTimes(1))

    await user.click(publishBtn)
    await waitFor(() => expect(mockPublishRevision).toHaveBeenCalledTimes(2))

    const expectedKey = `publish:ch-1:rev-1:${matchingHash}`
    expect(mockPublishMedia).toHaveBeenCalledWith(expect.anything(), ASSET_ID)
    expect(mockPublishRevision).toHaveBeenNthCalledWith(
      1,
      expect.anything(),
      expect.objectContaining({
        chapterId: 'ch-1',
        expectedPublishedRevisionId: 'rev-1',
        candidateHash: matchingHash,
        idempotencyKey: expectedKey,
        audioTracks: [{ track_key: 'cd1-track-01', label: 'CD1 Track 01' }],
      }),
    )
    expect(mockPublishRevision).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      expect.objectContaining({
        idempotencyKey: expectedKey,
      }),
    )
    expect(mockSaveDraft).not.toHaveBeenCalled()
  })

  it('fails fast with error toast when fresh media check finds missing referenced asset', async () => {
    const user = userEvent.setup()
    mockLoadMediaStatuses.mockResolvedValue({ [ASSET_ID]: 'missing' })

    renderWithRouter(
      <>
        <AdminEbookChapterScreen ebookId="eb-1" chapterId="ch-1" />
        <ToastProbe />
      </>,
    )
    await screen.findByText('제1과 소개')

    const publishBtn = screen.getByRole('button', { name: 'Xuất bản phiên bản mới' })
    await waitFor(() => expect(publishBtn).toBeEnabled())
    await user.click(publishBtn)

    await waitFor(() => {
      expect(screen.getByText(/tệp media tham chiếu không tồn tại/i)).toBeInTheDocument()
    })
    expect(mockPublishMedia).not.toHaveBeenCalled()
    expect(mockPublishRevision).not.toHaveBeenCalled()
  })

  it('reports error toast when chapter image upload partially fails', async () => {
    mockUploadMedia
      .mockResolvedValueOnce('00000000-0000-4000-8000-0000000fa002')
      .mockRejectedValueOnce(new Error('upload failed'))

    renderWithRouter(
      <>
        <AdminEbookChapterScreen ebookId="eb-1" chapterId="ch-1" />
        <ToastProbe />
      </>,
    )
    await screen.findByText('제1과 소개')

    const fileInput = document.querySelector('input[accept="image/png,image/jpeg,image/webp"]') as HTMLInputElement
    const fileOk = new File(['a'], 'a.png', { type: 'image/png' })
    const fileFail = new File(['b'], 'b.png', { type: 'image/png' })
    fireEvent.change(fileInput, { target: { files: [fileOk, fileFail] } })

    await waitFor(() => {
      const toast = screen.getByText(/1 tệp media; 1 tệp bị lỗi/i)
      expect(toast).toHaveAttribute('data-toast-type', 'error')
    })
  })

  it('shows actionable conflict alert on SQLSTATE 40001 publish conflict', async () => {
    const user = userEvent.setup()
    mockPublishRevision.mockRejectedValueOnce({ code: '40001', message: 'draft candidate_hash mismatch' })

    renderWithRouter(<AdminEbookChapterScreen ebookId="eb-1" chapterId="ch-1" />)
    await screen.findByText('제1과 소개')

    const publishBtn = screen.getByRole('button', { name: 'Xuất bản phiên bản mới' })
    await waitFor(() => expect(publishBtn).toBeEnabled())
    await user.click(publishBtn)

    expect(await screen.findByText('Xung đột phiên bản xuất bản (40001)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tải lại dữ liệu' })).toBeInTheDocument()
  })
  it('shows the source passage of a translation exercise in the preview', async () => {
    const sourceKey = 'translationSource:u1-write:u1-w1'
    const doc: EbookChapterDocument = {
      ...PURE_DOC,
      pages: [
        {
          ...PURE_DOC.pages[0]!,
          blocks: [
            {
              blockId: 'u1-write',
              kind: 'exercise-write',
              exerciseVersion: 1,
              payload: { surface: 'translation', items: [{ itemId: 'u1-w1', translationSource: { languageCode: 'vi' } }] },
            },
          ],
        },
      ],
    }
    const translations = { vi: { [sourceKey]: 'Tôi là sinh viên năm nhất.' } }
    const studio = makeStudio('')
    mockLoadStudio.mockResolvedValue({
      ...studio,
      draft: { ...studio.draft!, documentJson: doc, draftTranslationsJson: translations, mediaAssetIds: [] },
    })

    renderWithRouter(<AdminEbookChapterScreen ebookId="eb-1" chapterId="ch-1" />)
    await screen.findByText('제1과 소개')

    await waitFor(() => expect(document.querySelector('[data-translation-source="ready"]')).not.toBeNull())
    expect(document.querySelector('[data-translation-source="ready"]')?.textContent).toContain('Tôi là sinh viên năm nhất.')
  })

  it('previews warm paper with the same palette and scheme as the reader', async () => {
    mockLoadStudio.mockResolvedValue(makeStudio(''))
    renderWithRouter(<AdminEbookChapterScreen ebookId="eb-1" chapterId="ch-1" />)
    await screen.findByText('제1과 소개')
    const warmPaper = screen.getByRole('button', { name: 'Giấy ấm' })
    const frame = () => warmPaper.closest('section[aria-labelledby="admin-chapter-preview"]')!.querySelector('[data-preview-surface]')
    await waitFor(() => expect(frame()).toHaveClass('scheme-paper'))
    expect(frame()).not.toHaveAttribute('data-reader-theme')

    await userEvent.click(warmPaper)
    expect(frame()).toHaveAttribute('data-reader-theme', 'sepia')
    expect(frame()).toHaveClass('scheme-sepia')
    expect(frame()).not.toHaveClass('scheme-paper')
  })
})
