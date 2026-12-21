import { describe, expect, it } from 'vitest'

import { decodeCsvBytes } from './csv-decode'

const bytes = (values: number[]) => new Uint8Array(values).buffer

describe('decodeCsvBytes', () => {
  it('reads UTF-8, with or without a BOM, as is', () => {
    const utf8 = new TextEncoder().encode('한국어,Korean\n학교,school')
    expect(decodeCsvBytes(utf8.buffer)).toBe('한국어,Korean\n학교,school')
    const withBom = new Uint8Array([0xef, 0xbb, 0xbf, ...utf8])
    expect(decodeCsvBytes(withBom.buffer).replace(/^﻿/, '')).toBe('한국어,Korean\n학교,school')
  })

  it('reads EUC-KR / CP949 files (Excel in Korea) instead of showing replacement characters', () => {
    const eucKr = bytes([0xc7, 0xd1, 0xb1, 0xb9, 0xbe, 0xee, 0x2c, 0x4b, 0x6f, 0x72, 0x65, 0x61, 0x6e])
    expect(decodeCsvBytes(eucKr)).toBe('한국어,Korean')
  })

  it('reads UTF-16 "Unicode text" files by their byte order mark', () => {
    const le = bytes([0xff, 0xfe, 0x5c, 0xd5, 0x6d, 0xad])
    expect(decodeCsvBytes(le).replace(/^﻿/, '')).toBe('한국')
    const be = bytes([0xfe, 0xff, 0xd5, 0x5c, 0xad, 0x6d])
    expect(decodeCsvBytes(be).replace(/^﻿/, '')).toBe('한국')
  })

  it('reads an empty file as empty text', () => {
    expect(decodeCsvBytes(bytes([]))).toBe('')
  })
})
