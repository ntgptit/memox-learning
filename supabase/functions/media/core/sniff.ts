// Recognises a file by its first bytes, so a file declared as one type cannot be another (an HTML page named .png).
// It checks the container's signature only: it does not decode the media or scan it for malware.

export type SniffFormat = 'mp3' | 'wav' | 'ogg' | 'mp4' | 'webm' | 'png' | 'jpeg' | 'webp' | 'pdf'

/** How many leading bytes the sniffer needs. */
export const SNIFF_BYTES = 4096

/** Major brands of the ISO base media family that are audio or video (a HEIC photo has a "heic" brand and is refused). */
const MP4_BRANDS = new Set(['isom', 'iso2', 'iso3', 'iso4', 'iso5', 'iso6', 'iso7', 'iso8', 'iso9', 'mp41', 'mp42', 'avc1', 'M4A ', 'M4B ', 'M4V ', 'dash'])

function ascii(bytes: Uint8Array, start: number, length: number): string {
  let text = ''
  for (let index = start; index < start + length && index < bytes.length; index++) text += String.fromCharCode(bytes[index] ?? 0)
  return text
}

function startsWith(bytes: Uint8Array, signature: readonly number[]): boolean {
  return signature.every((value, index) => bytes[index] === value)
}

function isMp3(bytes: Uint8Array): boolean {
  if (ascii(bytes, 0, 3) === 'ID3') return (bytes[3] ?? 0xff) < 0xff
  const first = bytes[0] ?? 0
  const second = bytes[1] ?? 0
  const frameSync = first === 0xff && (second & 0xe0) === 0xe0
  // Version 01 and layer 00 are reserved values.
  return frameSync && ((second >> 3) & 3) !== 1 && ((second >> 1) & 3) !== 0
}

function isMp4(bytes: Uint8Array): boolean {
  if (ascii(bytes, 4, 4) !== 'ftyp') return false
  const size = ((bytes[0] ?? 0) << 24) | ((bytes[1] ?? 0) << 16) | ((bytes[2] ?? 0) << 8) | (bytes[3] ?? 0)
  // Size 1 means a 64-bit size follows; otherwise the box holds at least its header and a brand.
  if (size !== 1 && size < 12) return false
  return MP4_BRANDS.has(ascii(bytes, 8, 4))
}

function isWebm(bytes: Uint8Array): boolean {
  if (!startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3])) return false
  // The EBML header names its document type: "webm" for WebM, "matroska" for a general Matroska file, which is refused.
  return ascii(bytes, 0, 64).includes('webm')
}

/** The format the bytes show, or null when they match none of the allowed ones. */
export function sniffFormat(bytes: Uint8Array): SniffFormat | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png'
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'jpeg'
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'webp'
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WAVE') return 'wav'
  if (ascii(bytes, 0, 5) === '%PDF-') return 'pdf'
  if (ascii(bytes, 0, 4) === 'OggS') return 'ogg'
  if (isMp4(bytes)) return 'mp4'
  if (isWebm(bytes)) return 'webm'
  if (isMp3(bytes)) return 'mp3'
  return null
}
