// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'

import { downloadFile } from './download-file'

afterEach(() => vi.restoreAllMocks())

describe('downloadFile', () => {
  it('clicks a link named after the file, then takes the link and the URL away', () => {
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    const clicked: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(`${this.download}|${this.href}|${String(document.body.contains(this))}`)
    })
    downloadFile('a,b', 'deck.csv', 'text/csv')
    expect(clicked).toEqual(['deck.csv|blob:x|true'])
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x')
    expect(document.querySelector('a')).toBeNull()
  })
})
