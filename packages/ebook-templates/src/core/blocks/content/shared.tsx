import type { ReactNode } from 'react'
import { explanationLangAttrs, type BilingualParts } from '../../explanation/lang-attrs.ts'
import { type useEbookRenderContext, useHost, type useKit } from '../../kit/context.tsx'
import { renderInlineEmphasis } from '../../primitives/index.ts'
import { translationKey, type EbookContentBlock } from '../../schema/index.ts'
import type { EbookRuntimeHost } from '../../host/runtime-host.ts'
import type { useAsideContinuation } from '../../primitives/aside-context.tsx'
import type { useStudyGuide } from '../../study-guide/index.ts'
import { bilingualText, explanationAttrs, resolveTranslation, titleTranslation } from '../translation-text.ts'

export type ContentViewContext = Pick<ReturnType<typeof useKit>, 'coreKit' | 'capabilities' | 'strategies'> &
  Pick<ReturnType<typeof useEbookRenderContext>, 'mode' | 'templateKey' | 'customBlockRenderers'> & {
    readonly host: EbookRuntimeHost
    readonly aside: ReturnType<typeof useAsideContinuation>
    readonly studyGuide: ReturnType<typeof useStudyGuide>
    readonly showTr: EbookRuntimeHost['showTranslation']
    readonly tr: (key: string, source?: string) => ReturnType<typeof resolveTranslation>
  }

export type ContentView<K extends EbookContentBlock['kind']> = (ctx: ContentViewContext, block: Extract<EbookContentBlock, { kind: K }>) => ReactNode

export type ContentViews = { [K in EbookContentBlock['kind']]: ContentView<K> }

export function groupLinesByScene<T extends { lineId: string; assetId?: string; alt?: string; groupStart?: boolean }>(
  lines: readonly T[],
): Array<{ key: string; assetId?: string; alt?: string; groupStart: boolean; lines: T[] }> {
  const scenes: Array<{ key: string; assetId?: string; alt?: string; groupStart: boolean; lines: T[] }> = []
  for (const line of lines) {
    if (line.assetId !== undefined || line.groupStart === true || scenes.length === 0) {
      scenes.push({
        key: line.lineId,
        assetId: line.assetId,
        alt: line.alt,
        groupStart: line.groupStart === true,
        lines: [line],
      })
    } else {
      scenes[scenes.length - 1]!.lines.push(line)
    }
  }
  return scenes
}

export function BlockTitleTranslation({ blockId, title, className = '' }: { blockId: string; title: string; className?: string }): ReactNode {
  const host = useHost()
  const text = titleTranslation(host, translationKey.block(blockId), title)
  if (text === undefined) return null
  return (
    <p data-title-translation="" lang={host.translationLang} className={`eb-muted-ink text-pretty text-sm ${className}`}>
      {renderInlineEmphasis(text)}
    </p>
  )
}

export function SmallBlockTitle({ blockId, title, className }: { blockId: string; title: string | undefined; className: string }): ReactNode {
  const host = useHost()
  if (!title) return null
  const heading = <h3 {...explanationAttrs(host, translationKey.block(blockId))} className={className}>{renderInlineEmphasis(title)}</h3>
  if (titleTranslation(host, translationKey.block(blockId), title) === undefined) return heading
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      {heading}
      <BlockTitleTranslation blockId={blockId} title={title} />
    </div>
  )
}

export function BilingualLine({
  source,
  translated,
  explanationLang,
  translationLang,
  sourceClassName,
}: BilingualParts & {
  translationLang?: string
  sourceClassName: string
}): ReactNode {
  if (!source && !translated) return null
  return (
    <div className="flex flex-col gap-0.5">
      {source ? <p {...explanationLangAttrs(explanationLang)} className={sourceClassName}>{renderInlineEmphasis(source)}</p> : null}
      {translated ? (
        <p lang={translationLang} className="eb-muted-ink max-w-prose text-pretty text-sm">
          {renderInlineEmphasis(translated)}
        </p>
      ) : null}
    </div>
  )
}

const CAPTION_MARKER = /^[\u2460-\u2473\u24d0-\u24e9]\s*/

export function joinBilingualCaption(source: string | undefined, translated: string | undefined): string | undefined {
  if (!source || !translated) return source ?? translated
  const marker = CAPTION_MARKER.exec(source)?.[0].trim()
  if (marker === undefined || !translated.startsWith(marker)) return `${source} · ${translated}`
  if (source.trim() === marker) return translated
  return `${source} · ${translated.slice(marker.length).trim()}`
}

export function captionText(host: EbookRuntimeHost, blockId: string, caption?: string): string | undefined {
  const { source, translated } = bilingualText(host, caption, translationKey.caption(blockId))
  return joinBilingualCaption(source, translated)
}
