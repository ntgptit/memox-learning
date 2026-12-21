const READER_PATH = /^\/stories\/[^/]+\/chapters\/[^/]+\/?$/

export function restoresScroll({ location }: { location: { pathname: string } }): boolean {
  return !READER_PATH.test(location.pathname)
}
