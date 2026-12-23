import type { ReactNode } from 'react'

import type { EbookOptionalCapabilities } from '../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../core/primitives/index.ts'

type MissingPictureProps = Parameters<NonNullable<EbookOptionalCapabilities['MissingPicture']>>[0]

const BOX_BY_PLACE: Readonly<Record<MissingPictureProps['place'], string>> = {
  group: 'min-h-24 w-full p-3',
  'item-large': 'min-h-24 w-40 shrink-0 overflow-hidden p-3',
  item: 'min-h-20 w-28 shrink-0 overflow-hidden p-2 sm:w-32',
}

/** Says what the picture shows when it did not load, so the question can still be answered. */
export function KgiuMissingPicture({ place, slotId, name, description, descriptionLang, aspectRatio }: MissingPictureProps): ReactNode {
  return (
    <div
      role="img"
      aria-label={name}
      lang={descriptionLang}
      data-media-size={place === 'group' ? undefined : place === 'item-large' ? 'large' : 'default'}
      data-media-slot={slotId}
      style={aspectRatio ? { aspectRatio } : undefined}
      className={`eb-image-placeholder flex items-center justify-center rounded-lg border border-dashed border-border text-center text-xs ${BOX_BY_PLACE[place]}`}
    >
      {place === 'group' ? (
        renderInlineEmphasis(description)
      ) : (
        <span data-slot="placeholder-label" className="line-clamp-4">{renderInlineEmphasis(description)}</span>
      )}
    </div>
  )
}
