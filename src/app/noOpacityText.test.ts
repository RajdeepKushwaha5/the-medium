/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = resolve(process.cwd(), 'src') + '/'

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full))
    else if (/\.(tsx?|css)$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(full)
  }
  return out
}

describe('no opacity text colours (R1.4)', () => {
  it('uses no Tailwind opacity suffix on a text-* colour anywhere in src', () => {
    const offenders: string[] = []
    // Matches text-parchment/80, placeholder:text-parchment/40, text-brass-300/90, text-[#fff]/50.
    const pattern = /\btext-[a-z0-9-]+\/\d+|\btext-\[[^\]]+\]\/\d+/g
    for (const file of sourceFiles(SRC)) {
      const lines = readFileSync(file, 'utf8').split('\n')
      lines.forEach((line, i) => {
        for (const m of line.matchAll(pattern)) offenders.push(`${file.slice(SRC.length)}:${i + 1} ${m[0]}`)
      })
    }
    expect(offenders).toEqual([])
  })
})
