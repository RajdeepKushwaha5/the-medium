/// <reference types="node" />
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * R3.1: the production build ships no texture or photo. Runs against `dist/` and is
 * skipped when there is no build yet (`npm run build` first, as CI does).
 */
const dist = resolve(process.cwd(), 'dist')
const MAX_IMAGE_BYTES = 20 * 1024
const RASTER = /\.(png|jpe?g|webp|avif|gif|bmp)$/i

function walk(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...walk(full))
    else out.push(full)
  }
  return out
}

describe.skipIf(!existsSync(dist))('production assets (R3.1)', () => {
  const files = existsSync(dist) ? walk(dist).map((f) => relative(dist, f).replace(/\\/g, '/')) : []

  it('contains no raster image outside dist/mediapipe', () => {
    const images = files.filter((f) => RASTER.test(f) && !f.startsWith('mediapipe/'))
    expect(images).toEqual([])
  })

  it('contains no image over 20 KB outside dist/mediapipe', () => {
    const big = files
      .filter((f) => /\.(svg|png|jpe?g|webp|avif|gif)$/i.test(f) && !f.startsWith('mediapipe/'))
      .filter((f) => statSync(join(dist, f)).size > MAX_IMAGE_BYTES)
    expect(big).toEqual([])
  })
})
