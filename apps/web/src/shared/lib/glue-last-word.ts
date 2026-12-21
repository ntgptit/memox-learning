export function glueLastWord(text: string): string {
  return text.replace(/\s+(?=\S+$)/u, ' ')
}
