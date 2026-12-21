import { InfoIcon, TriangleAlertIcon } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { useT } from '@/shared/hooks/use-t'

export interface EbookReaderNoticesProps {
  templateOutdated: boolean
  unsupportedBlockCount: number
  brokenBlockCount: number
}

export function EbookReaderNotices({ templateOutdated, unsupportedBlockCount, brokenBlockCount }: EbookReaderNoticesProps) {
  const t = useT()
  const hasBroken = brokenBlockCount > 0
  const hasInfo = templateOutdated || unsupportedBlockCount > 0
  if (!hasBroken && !hasInfo) return null
  return (
    <div className="flex flex-col gap-3 px-3 pt-3 sm:px-0 sm:pt-0">
      {hasBroken ? (
        <Alert data-reader-notice="broken">
          <TriangleAlertIcon aria-hidden="true" />
          <AlertDescription>{t('ebooks.reader.brokenBlocks', { count: brokenBlockCount })}</AlertDescription>
        </Alert>
      ) : null}
      {hasInfo ? (
        <Alert data-reader-notice="">
          <InfoIcon aria-hidden="true" />
          <AlertDescription className="flex flex-col gap-1">
            {templateOutdated ? <span>{t('ebooks.reader.templateOutdated')}</span> : null}
            {unsupportedBlockCount > 0 ? <span>{t('ebooks.reader.unsupportedBlocks', { count: unsupportedBlockCount })}</span> : null}
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}
