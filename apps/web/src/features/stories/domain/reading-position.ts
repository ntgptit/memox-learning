export interface ChapterRef {
  id: string
  position: number
}

export interface ReadingPosition {
  chapterId: string | null
  paragraphId: string | null
  charOffset: number
  paragraphPosition: number | null
  ratio: number
  readChapterIds: string[]
  readAt: string | null
}

export interface ChapterPlace {
  paragraphId: string | null
  charOffset: number
  paragraphPosition: number | null
  ratio: number
  readAt: string | null
}

export type ChapterPlaces = Readonly<Record<string, ChapterPlace>>

export const START_POSITION: ReadingPosition = {
  chapterId: null,
  paragraphId: null,
  charOffset: 0,
  paragraphPosition: null,
  ratio: 0,
  readChapterIds: [],
  readAt: null,
}

export function parseReadChapterIds(value: unknown): string[] {
  let parsed = value
  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value) as unknown
    } catch {
      return []
    }
  }
  if (!Array.isArray(parsed)) return []
  return (parsed as unknown[]).filter((item): item is string => typeof item === 'string')
}

const readTime = (position: ReadingPosition) => (position.readAt === null ? Number.NEGATIVE_INFINITY : Date.parse(position.readAt) || Number.NEGATIVE_INFINITY)

export function mergePositions(a: ReadingPosition, b: ReadingPosition): ReadingPosition {
  const [newer, older] = readTime(b) > readTime(a) ? [b, a] : [a, b]
  const readChapterIds = [...newer.readChapterIds, ...older.readChapterIds.filter((id) => !newer.readChapterIds.includes(id))]
  return { ...newer, readChapterIds }
}

const NO_READ_AT = Number.NEGATIVE_INFINITY

const placeTime = (readAt: string | null) => (readAt === null ? NO_READ_AT : Date.parse(readAt) || NO_READ_AT)

export function chapterResumePosition(position: ReadingPosition, places: ChapterPlaces, chapterId: string): ReadingPosition {
  const place = places[chapterId]
  const storyIsHere = position.chapterId === chapterId
  if (place === undefined) return storyIsHere ? position : { ...START_POSITION, chapterId, readChapterIds: position.readChapterIds }
  if (storyIsHere && placeTime(position.readAt) >= placeTime(place.readAt)) return position
  return { ...place, chapterId, readChapterIds: position.readChapterIds }
}

export function isStartPlace(place: Pick<ChapterPlace, 'paragraphId' | 'paragraphPosition' | 'ratio'>): boolean {
  return place.paragraphId === null && place.paragraphPosition === null && place.ratio === 0
}

export function openAtStart(position: ReadingPosition, chapterId: string, startAt: number | undefined): ReadingPosition {
  if (startAt === undefined || placeTime(position.readAt) > startAt) return position
  return { ...START_POSITION, chapterId, readChapterIds: position.readChapterIds }
}

export function resetChapter(position: ReadingPosition, chapterId: string, at: string): ReadingPosition {
  const readChapterIds = position.readChapterIds.filter((id) => id !== chapterId)
  if (position.chapterId !== chapterId) return { ...position, readChapterIds }
  return { ...START_POSITION, chapterId, readChapterIds, readAt: at }
}

export type ResumeTarget =
  | { kind: 'start'; chapterId: string }
  | { kind: 'continue'; chapterId: string; number: number }
  | { kind: 'finished'; waitingForMore: boolean }
  | { kind: 'empty' }

export function resumeTarget(position: ReadingPosition, chapters: readonly ChapterRef[], isCompleted: boolean): ResumeTarget {
  const ordered = [...chapters].sort((a, b) => a.position - b.position)
  const first = ordered[0]
  if (first === undefined) return { kind: 'empty' }
  const currentIndex = position.chapterId === null ? -1 : ordered.findIndex((chapter) => chapter.id === position.chapterId)
  if (currentIndex < 0) return { kind: 'start', chapterId: first.id }
  const current = ordered[currentIndex] as ChapterRef
  if (!position.readChapterIds.includes(current.id)) return { kind: 'continue', chapterId: current.id, number: currentIndex + 1 }
  const next = ordered.slice(currentIndex + 1).find((chapter) => !position.readChapterIds.includes(chapter.id))
  if (next !== undefined) return { kind: 'continue', chapterId: next.id, number: ordered.indexOf(next) + 1 }
  return { kind: 'finished', waitingForMore: !isCompleted }
}
