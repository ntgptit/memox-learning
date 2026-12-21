/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const srcDir = fileURLToPath(new URL('../../', import.meta.url))
const sourceFile = /\.tsx$/
const skipped = /(\.test\.tsx$|\/shared\/ui\/primitives\/|\/components\/ui\/table\.tsx$|\/app\/dev\/)/
const hidden = /\[scrollbar-width:none\]|scrollbar-none/

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    return entry.isDirectory() ? files(path) : [path]
  })
}

describe('horizontal scroll strips', () => {
  it('hide their scrollbar', () => {
    const offenders: string[] = []
    for (const file of files(srcDir)) {
      const name = file.replace(/\\/g, '/')
      if (!sourceFile.test(name) || skipped.test(name)) continue
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, index) => {
          if (/overflow-x-(auto|scroll)\b/.test(line) && !hidden.test(line)) offenders.push(`${relative(srcDir, file)}:${index + 1}: ${line.trim().slice(0, 140)}`)
        })
    }
    expect(offenders).toEqual([])
  })
})
