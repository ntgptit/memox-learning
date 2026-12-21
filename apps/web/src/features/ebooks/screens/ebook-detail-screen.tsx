import { useParams } from '@tanstack/react-router'

import { useFrameTitle } from '@/shared/hooks/use-frame-title'

import { useEbookDetail } from '../hooks/use-ebook-detail'
import { EbookDetailView } from '../ui/ebook-detail-view'

export function EbookDetailScreen({ ebookId: propEbookId }: { ebookId?: string } = {}) {
  const params = useParams({ strict: false }) as { ebookId?: string }
  const ebookId = propEbookId ?? params.ebookId ?? ''
  const state = useEbookDetail(ebookId)

  useFrameTitle(state.detail?.ebook.title)

  return (
    <EbookDetailView
      status={state.status}
      detail={state.detail}
      coverUrl={state.coverUrl}
      libraryBusy={state.libraryBusy}
      downloadedOnDevice={state.downloadedOnDevice}
      removeConfirmOpen={state.removeConfirmOpen}
      selectedLanguageId={state.selectedLanguageId}
      resumeChapterId={state.resumeChapterId}
      isResuming={state.isResuming}
      onSelectLanguage={state.onSelectLanguage}
      onDownloadOffline={state.onDownloadOffline}
      onRequestRemoveDownload={state.onRequestRemoveDownload}
      onConfirmRemoveDownload={state.onConfirmRemoveDownload}
      onCancelRemoveDownload={state.onCancelRemoveDownload}
      onRetry={state.retry}
    />
  )
}
