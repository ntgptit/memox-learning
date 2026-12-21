export function decodeCsvBytes(bytes: ArrayBuffer): string {
  const view = new Uint8Array(bytes)
  if (view[0] === 0xff && view[1] === 0xfe) return new TextDecoder('utf-16le').decode(view)
  if (view[0] === 0xfe && view[1] === 0xff) return new TextDecoder('utf-16be').decode(view)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(view)
  } catch {
    return new TextDecoder('euc-kr').decode(view)
  }
}
