import type { CSSProperties, ReactNode } from 'react'

import { explanationLangAttrs } from '../../core/explanation/lang-attrs.ts'
import { useHost } from '../../core/kit/context.tsx'
import type { EbookIllustrationGalleryItem } from '../../core/kit/contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'

interface StripProps {
  readonly items: readonly EbookIllustrationGalleryItem[]
}

function StripPicture({ item }: { item: EbookIllustrationGalleryItem }): ReactNode {
  const host = useHost()
  if (item.src) {
    return <img src={item.src} alt={stripInlineEmphasis(item.alt)} decoding="async" data-strip-picture="" className="block h-auto w-full object-contain" />
  }
  return (
    <div
      role="img"
      aria-label={stripInlineEmphasis(item.alt)}
      lang={host.showTranslation ? host.translationLang : undefined}
      data-strip-picture=""
      className="kgiu-img-placeholder flex aspect-3/4 w-full items-center justify-center p-2 text-center text-xs"
    >
      <span data-slot="placeholder-label" className="line-clamp-4">{renderInlineEmphasis(item.alt)}</span>
    </div>
  )
}

/** One strip of touching frames, read by number. */
export function KgiuComicStrip({ items }: StripProps): ReactNode {
  return (
    <ol data-appearance="comic-5" className="kgiu-comic mx-auto grid list-none grid-cols-2 sm:grid-cols-5">
      {items.map((item) => (
        <li key={item.itemId} data-comic-frame="" className="flex min-w-0 flex-col">
          {item.caption ? (
            <span data-comic-number="" className="px-1.5 py-0.5 font-sans text-sm font-bold tabular-nums">{renderInlineEmphasis(item.caption)}</span>
          ) : null}
          <StripPicture item={item} />
        </li>
      ))}
    </ol>
  )
}

/** The first line of a caption is the date on the axis, the rest is what happened. */
export function KgiuTimeline({ items }: StripProps): ReactNode {
  const host = useHost()
  return (
    <div data-timeline-frame="">
    <ol data-appearance="timeline" className="kgiu-timeline list-none" style={{ '--kgiu-timeline-n': items.length } as CSSProperties}>
      {items.map((item, idx) => {
        const [date, ...rest] = (item.captionParts?.source ?? item.caption ?? '').split('\n')
        const event = rest.join('\n').trim()
        const translated = item.captionParts?.source ? item.captionParts.translated : undefined
        return (
          <li key={item.itemId} data-timeline-item={idx % 2 === 0 ? 'above' : 'below'} className="kgiu-timeline-item min-w-0">
            <div data-timeline-text="" className="kgiu-timeline-text min-w-0">
              {date ? <p data-timeline-date="" className="font-sans font-bold tabular-nums">{renderInlineEmphasis(date)}</p> : null}
              {event ? <p {...explanationLangAttrs(item.captionParts?.explanationLang)} className="whitespace-pre-line text-pretty">{renderInlineEmphasis(event)}</p> : null}
              {translated ? <p lang={host.translationLang} className="kgiu-translation-line whitespace-pre-line text-pretty">{renderInlineEmphasis(translated)}</p> : null}
            </div>
            <div data-timeline-picture="" className="min-w-0">
              <StripPicture item={item} />
            </div>
          </li>
        )
      })}
    </ol>
    </div>
  )
}
