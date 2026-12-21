import { describe, expect, it } from 'vitest'

import { sniffFormat } from './sniff.ts'

const bytes = (...values: number[]) => new Uint8Array(values)
const text = (value: string) => new TextEncoder().encode(value)
const concat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}
const ftyp = (brand: string) => concat(bytes(0, 0, 0, 0x18), text('ftyp'), text(brand), bytes(0, 0, 0, 0), text('isomiso2'))

describe('sniffFormat', () => {
  it('recognises each allowed format', () => {
    expect(sniffFormat(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0))).toBe('png')
    expect(sniffFormat(bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0x10))).toBe('jpeg')
    expect(sniffFormat(concat(text('RIFF'), bytes(1, 2, 3, 4), text('WEBPVP8 ')))).toBe('webp')
    expect(sniffFormat(concat(text('RIFF'), bytes(1, 2, 3, 4), text('WAVEfmt ')))).toBe('wav')
    expect(sniffFormat(text('%PDF-1.7\n%'))).toBe('pdf')
    expect(sniffFormat(text('OggS\u0000\u0002'))).toBe('ogg')
    expect(sniffFormat(concat(text('ID3'), bytes(4, 0, 0, 0, 0, 0, 0)))).toBe('mp3')
    expect(sniffFormat(bytes(0xff, 0xfb, 0x90, 0x44))).toBe('mp3')
    expect(sniffFormat(ftyp('isom'))).toBe('mp4')
    expect(sniffFormat(ftyp('M4A '))).toBe('mp4')
    expect(sniffFormat(concat(bytes(0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0x82, 0x84), text('webm'), bytes(0x42, 0x87)))).toBe('webm')
  })

  it('refuses a web page, a script and an SVG whatever they are called', () => {
    expect(sniffFormat(text('<!DOCTYPE html><html>'))).toBeNull()
    expect(sniffFormat(text('<script>alert(1)</script>'))).toBeNull()
    expect(sniffFormat(text('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull()
    expect(sniffFormat(text('GIF89a'))).toBeNull()
  })

  it('refuses a general Matroska file, a HEIC photo and reserved MP3 header values', () => {
    expect(sniffFormat(concat(bytes(0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0x82, 0x88), text('matroska')))).toBeNull()
    expect(sniffFormat(ftyp('heic'))).toBeNull()
    expect(sniffFormat(bytes(0xff, 0xe9, 0x90, 0x44))).toBeNull() // version bits 01 are reserved
    expect(sniffFormat(bytes(0xff, 0xf9, 0x90, 0x44))).toBeNull() // layer bits 00 are reserved (AAC ADTS looks like this)
  })

  it('refuses empty or too-short input and a PDF whose header is not first', () => {
    expect(sniffFormat(new Uint8Array(0))).toBeNull()
    expect(sniffFormat(bytes(0x89, 0x50))).toBeNull()
    expect(sniffFormat(concat(text('junk'), text('%PDF-1.4')))).toBeNull()
  })
})
