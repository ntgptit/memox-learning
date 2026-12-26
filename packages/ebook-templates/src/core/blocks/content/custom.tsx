import type { ReactNode } from 'react'
import { useHost, useKit } from '../../kit/context.tsx'
import { renderInlineEmphasis } from '../../primitives/index.ts'
import { isKnownEbookBlockKind, UNSUPPORTED_BLOCK_TYPE_ID, resolveCustomBlockRenderer } from '../../schema/index.ts'
import type { ContentView } from './shared.tsx'

function UnsupportedBlockNotice({
  fallbackText,
  hasAuthorFallback,
  originalKind,
}: {
  fallbackText: string
  hasAuthorFallback: boolean
  originalKind: unknown
}): ReactNode {
  const { coreKit } = useKit()
  const host = useHost()
  if (typeof originalKind === 'string' && isKnownEbookBlockKind(originalKind)) {
    return (
      <div data-ebook-unsupported-block="" data-ebook-broken-block={originalKind}>
        <coreKit.NoteCallout tone="info" title={host.t('ebook.block.brokenTitle')}>
          <p className="whitespace-pre-line">{host.t('ebook.block.brokenBody')}</p>
        </coreKit.NoteCallout>
      </div>
    )
  }
  return (
    <div data-ebook-unsupported-block="">
      <coreKit.NoteCallout tone="info" title={host.t('ebook.block.unsupportedTitle')}>
        <p className="whitespace-pre-line">{hasAuthorFallback ? renderInlineEmphasis(fallbackText) : host.t('ebook.block.unsupportedBody')}</p>
      </coreKit.NoteCallout>
    </div>
  )
}


export const renderCustomBlock: ContentView<'custom'> = (ctx, block) => {
  const { coreKit, host, mode, templateKey, customBlockRenderers, studyGuide } = ctx
  if (block.payload.customTypeId === UNSUPPORTED_BLOCK_TYPE_ID) {
    return (
      <UnsupportedBlockNotice
        fallbackText={block.payload.fallbackText}
        hasAuthorFallback={block.payload.data.hasAuthorFallback === true}
        originalKind={block.payload.data.originalKind}
      />
    )
  }
  const customRenderer = resolveCustomBlockRenderer(customBlockRenderers, block.payload.customTypeId, templateKey)
  if (customRenderer) {
    return customRenderer({
      blockId: block.blockId,
      customTypeId: block.payload.customTypeId,
      payloadVersion: block.payload.payloadVersion,
      fallbackText: block.payload.fallbackText,
      data: block.payload.data,
      mode,
      host,
    })
  }
  const fallbackBody =
    block.payload.customTypeId === 'topik/topik-2-recipe:listening-transcript' &&
    !studyGuide.isProtectedBlockUnlocked(block.blockId)
      ? studyGuide.hiddenHintForNote(block.blockId) ||
        host.t('ebook.studyGuide.afterCheckHint')
      : block.payload.fallbackText
  return (
    <div data-ebook-custom-fallback={block.payload.customTypeId}>
      <coreKit.NoteCallout tone="info" title={host.t('ebook.custom.fallbackTitle')}>
        <p className="whitespace-pre-line">{renderInlineEmphasis(fallbackBody)}</p>
      </coreKit.NoteCallout>
    </div>
  )
}
