export function isSameLanguage(code: string, other: string): boolean {
  return primarySubtag(code) === primarySubtag(other)
}

function primarySubtag(code: string): string {
  return code.split('-')[0]?.toLowerCase() ?? ''
}
