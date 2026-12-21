export function mediaFailureMessage(
  code: string | null,
): 'admin.media.failed.rule' | 'admin.media.failed.quota' | 'admin.media.failed.rejected' | 'admin.media.failed.upload' | 'admin.media.failed.storage' | 'admin.content.failed' {
  if (code === '23514') return 'admin.media.failed.rule'
  if (code === '53100') return 'admin.media.failed.quota'
  if (code === 'rejected') return 'admin.media.failed.rejected'
  if (code === 'upload_failed') return 'admin.media.failed.upload'
  if (code === 'storage_unavailable') return 'admin.media.failed.storage'
  return 'admin.content.failed'
}
