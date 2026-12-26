/** The index a run of layout-shots.mjs writes: one sha256 per picture and per DOM tree, under a key that says what was drawn. */
export type ShotIndex = Readonly<Record<string, string>>

export type ShotOrder = 'normal' | 'reversed'

export interface ShotName {
  readonly book: string
  readonly scheme: 'light' | 'dark'
  /** The order of the stylesheets in the page: as the build loads them, or the lazy chunks first. */
  readonly order: ShotOrder
  readonly width: number
  /** The `data-page-id` of the page in the picture, or `dom` for the HTML of the book. */
  readonly id: string
}

export const shotKey = ({ book, scheme, order, width, id }: ShotName): string => [book, scheme, order, String(width), id].join('|')

const bookOf = (key: string): string => key.split('|')[0] ?? ''
const orderOf = (key: string): string => key.split('|')[2] ?? ''
const swapOrder = (key: string, order: ShotOrder): string => key.split('|').with(2, order).join('|')

export interface ShotScope {
  readonly books?: readonly string[]
  readonly order?: ShotOrder
}

const inScope = ({ books, order }: ShotScope) => (key: string): boolean => (books === undefined || books.includes(bookOf(key))) && (order === undefined || orderOf(key) === order)

/** What differs between two runs: the same key with other bytes, a key only the first run has, a key only the second has. */
export function compareShotIndexes(before: ShotIndex, after: ShotIndex, scope: ShotScope = {}): { changed: string[]; missing: string[]; added: string[] } {
  const wanted = inScope(scope)
  const was = Object.keys(before).filter(wanted).sort()
  const is = Object.keys(after).filter(wanted).sort()
  return {
    changed: was.filter((key) => key in after && after[key] !== before[key]),
    missing: was.filter((key) => !(key in after)),
    added: is.filter((key) => !(key in before)),
  }
}

/** The pictures of one run that depend on the order of the stylesheets, each under its key in the normal order. */
export function compareOrders(index: ShotIndex, books?: readonly string[]): string[] {
  const wanted = inScope({ books })
  const normalKeys = new Set(Object.keys(index).filter(wanted).map((key) => swapOrder(key, 'normal')))
  return [...normalKeys].filter((key) => index[key] === undefined || index[key] !== index[swapOrder(key, 'reversed')]).sort()
}
