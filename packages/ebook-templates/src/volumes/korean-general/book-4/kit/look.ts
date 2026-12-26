import type { CSSProperties } from 'react'

const ROWS = /\s*\brows-(\d+)$/u
const ENDS = /\s+ends-(\d+)$/u

/** "low rows-60": the look of the block, and the height of its printed rows. "line-below ends-77": where the printed line ends, in hundredths of the text. */
export function lookOf(appearance: string | undefined): { look: string | undefined; row: string | undefined; ends: string | undefined } {
  const row = ROWS.exec(appearance ?? '')?.[1]
  const ends = ENDS.exec(appearance ?? '')?.[1]
  const look = appearance?.replace(ROWS, '').replace(ENDS, '')
  return { look: look === '' ? 'rows' : look, row, ends }
}

/** "photos-206x132-160x204": the printed width and height of every picture, one after the other. */
export function sizesOf(appearance: string | undefined, name: string): readonly CSSProperties[] {
  if (!appearance?.startsWith(`${name}-`)) return []
  return appearance.slice(name.length + 1).split('-').flatMap((size) => {
    const [width, height] = size.split('x')
    return width && height ? [{ '--b4-photo-w': width, '--b4-photo-h': height } as CSSProperties] : []
  })
}

/** "widths-196-189-134": the printed widths of the columns to connect. */
export function widthsOf(appearance: string | undefined): CSSProperties | undefined {
  const found = /^widths-(\d+(?:-\d+)+)$/u.exec(appearance ?? '')?.[1]
  return found === undefined ? undefined : ({ '--b4-match-columns': found.split('-').map((width) => `minmax(0, ${width}fr)`).join(' ') } as CSSProperties)
}
