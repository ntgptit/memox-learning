import type { ReactNode } from 'react'

import { renderInlineEmphasis } from '../primitives/book-inline-text.tsx'
import type { EbookLineBubble } from '../schema/index.ts'

export interface PictureBubble {
  readonly lineId: string
  readonly kind: EbookLineBubble
  /** Spoken by screen readers only; a name the book prints on the picture comes from `pictureNames`. */
  readonly speaker?: string
  readonly content: ReactNode
}

export function PictureBubbles({ bubbles }: { bubbles: readonly PictureBubble[] }): ReactNode {
  if (bubbles.length === 0) return null
  const speakers = [...new Set(bubbles.map((bubble) => bubble.speaker))]
  const bySpeaker = speakers.length === 2 && !speakers.includes(undefined)
  return (
    <div data-picture-bubbles={bubbles.length} data-bubble-sides={bySpeaker ? 'speakers' : undefined} className="flex min-w-0 flex-col gap-2">
      {bubbles.map((bubble) => (
        <div
          key={bubble.lineId}
          data-bubble={bubble.kind}
          data-bubble-line={bubble.lineId}
          data-bubble-side={bySpeaker ? speakers.indexOf(bubble.speaker) + 1 : undefined}
          className="min-w-0"
        >
          {bubble.speaker ? <span className="sr-only">{bubble.speaker}: </span> : null}
          {bubble.content}
        </div>
      ))}
    </div>
  )
}

function PictureNames({ names }: { names: readonly string[] }): ReactNode {
  return (
    <div data-picture-names={names.length} className={`flex min-w-0 gap-2 ${names.length === 1 ? 'justify-center' : 'justify-between'}`}>
      {names.map((name, idx) => (
        <span key={idx} className="min-w-0 text-pretty text-sm font-medium">
          {renderInlineEmphasis(name)}
        </span>
      ))}
    </div>
  )
}

/** Reading order of a picture that speaks: the picture, the names on it, its bubbles, then the sentence of the exercise. */
export function withPictureBubbles(picture: ReactNode, bubbles: readonly PictureBubble[], names: readonly string[] = []): ReactNode {
  if (bubbles.length === 0 && names.length === 0) return picture
  return (
    <div data-bubble-scene="" className="flex min-w-0 flex-col gap-2">
      {picture}
      {names.length > 0 ? <PictureNames names={names} /> : null}
      <PictureBubbles bubbles={bubbles} />
    </div>
  )
}

export function splitBubbleLines<T extends { bubble?: EbookLineBubble }>(
  lines: readonly T[] | undefined,
): { readonly bubbles: ReadonlyArray<T & { bubble: EbookLineBubble }>; readonly rest: readonly T[] } {
  const isBubble = (line: T): line is T & { bubble: EbookLineBubble } => line.bubble !== undefined
  return { bubbles: (lines ?? []).filter(isBubble), rest: (lines ?? []).filter((line) => !isBubble(line)) }
}
