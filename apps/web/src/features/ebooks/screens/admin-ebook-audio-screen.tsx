import { useFrameTitle } from '@/shared/hooks/use-frame-title'

import { useAdminEbookAudio } from '../hooks/use-admin-ebook-audio'
import { AdminEbookAudioView } from '../ui/admin-ebook-audio-view'

export function AdminEbookAudioScreen({ ebookId }: { ebookId: string }) {
  const audio = useAdminEbookAudio(ebookId)
  useFrameTitle(audio.data?.book?.title)

  return (
    <AdminEbookAudioView
      status={audio.status}
      ebookId={ebookId}
      data={audio.data}
      busy={audio.busy}
      busyTrackKey={audio.busyTrackKey}
      onRetry={audio.reload}
      onAddSlot={audio.addTrackSlot}
      onAttachFile={(trackKey, file) => { void audio.attachFile(trackKey, file) }}
      onBatchFiles={(files) => { void audio.batchAttachFiles(files) }}
      onDetachTrack={audio.detachTrack}
    />
  )
}
